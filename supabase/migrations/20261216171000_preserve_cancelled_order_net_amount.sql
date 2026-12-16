CREATE OR REPLACE FUNCTION public.update_order_status_atomic(
    p_order_id uuid,
    p_status text,
    p_financials jsonb DEFAULT '{}'::jsonb
)
RETURNS SETOF public.orders
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $function$
DECLARE
    v_order public.orders%ROWTYPE;
    v_item record;
    v_stock_delta integer;
    v_next_stock bigint;
    v_financials jsonb := COALESCE(p_financials, '{}'::jsonb);
    v_gateway_fee numeric;
    v_net_amount numeric;
    v_payout_status text;
    v_expected_payout_date date;
    v_payout_date date;
BEGIN
    IF p_status IS NULL OR p_status NOT IN (
        'Pendiente',
        'Pagado',
        'Enviado',
        'Entregado',
        'Cancelado',
        'Devolución'
    ) THEN
        RAISE EXCEPTION 'Selecciona un estado de pedido válido.'
            USING ERRCODE = '22023';
    END IF;

    SELECT orders.*
    INTO v_order
    FROM public.orders
    WHERE orders.id = p_order_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'No se encontró el pedido.'
            USING ERRCODE = 'P0002';
    END IF;

    IF v_order.status = p_status THEN
        RETURN NEXT v_order;
        RETURN;
    END IF;

    IF v_order.status NOT IN ('Cancelado', 'Devolución')
        AND p_status IN ('Cancelado', 'Devolución') THEN
        v_stock_delta := 1;
    ELSIF v_order.status IN ('Cancelado', 'Devolución')
        AND p_status NOT IN ('Cancelado', 'Devolución') THEN
        v_stock_delta := -1;
    ELSE
        v_stock_delta := 0;
    END IF;

    IF v_stock_delta <> 0 THEN
        FOR v_item IN
            SELECT
                order_items.product_id,
                SUM(order_items.quantity)::bigint AS quantity,
                MAX(products.name) AS product_name
            FROM public.order_items
            JOIN public.products
                ON products.id = order_items.product_id
            WHERE order_items.order_id = p_order_id
            GROUP BY order_items.product_id
            ORDER BY order_items.product_id
        LOOP
            v_next_stock := NULL;

            UPDATE public.products
            SET stock_qty = (products.stock_qty::bigint
                + v_stock_delta * v_item.quantity)::integer
            WHERE products.id = v_item.product_id
                AND products.stock_qty::bigint
                    + v_stock_delta * v_item.quantity BETWEEN 0 AND 2147483647
            RETURNING products.stock_qty INTO v_next_stock;

            IF v_next_stock IS NULL THEN
                IF v_stock_delta < 0 THEN
                    RAISE EXCEPTION
                        'Stock insuficiente para reactivar el pedido: "%" requiere % unidades.',
                        COALESCE(v_item.product_name, v_item.product_id::text),
                        v_item.quantity
                        USING ERRCODE = '23514';
                END IF;

                RAISE EXCEPTION
                    'No se pudo reponer el inventario del producto "%".',
                    COALESCE(v_item.product_name, v_item.product_id::text)
                    USING ERRCODE = '23514';
            END IF;
        END LOOP;
    END IF;

    IF p_status IN ('Cancelado', 'Devolución') THEN
        IF p_status = 'Cancelado' THEN
            v_net_amount := COALESCE(
                NULLIF(v_financials ->> 'net_amount', '')::numeric,
                v_order.total_amount
            );
            IF v_net_amount IS NULL OR v_net_amount < 0 THEN
                RAISE EXCEPTION 'El valor neto del pedido no es válido.'
                    USING ERRCODE = '22023';
            END IF;
        ELSE
            v_net_amount := 0;
        END IF;

        UPDATE public.orders
        SET
            status = p_status,
            gateway_fee = 0,
            net_amount = v_net_amount,
            payout_status = 'No aplica',
            expected_payout_date = NULL,
            payout_date = NULL
        WHERE orders.id = p_order_id
        RETURNING orders.* INTO v_order;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'No se pudo actualizar el estado del pedido.'
                USING ERRCODE = '42501';
        END IF;
    ELSE
        IF jsonb_typeof(v_financials) IS DISTINCT FROM 'object'
            OR NOT (v_financials ?& ARRAY[
                'gateway_fee',
                'net_amount',
                'payout_status',
                'expected_payout_date',
                'payout_date'
            ]) THEN
            RAISE EXCEPTION
                'No se recibieron los datos financieros necesarios para actualizar el pedido.'
                USING ERRCODE = '22023';
        END IF;

        v_gateway_fee := NULLIF(v_financials ->> 'gateway_fee', '')::numeric;
        v_net_amount := NULLIF(v_financials ->> 'net_amount', '')::numeric;
        v_payout_status := v_financials ->> 'payout_status';
        v_expected_payout_date :=
            NULLIF(v_financials ->> 'expected_payout_date', '')::date;
        v_payout_date := NULLIF(v_financials ->> 'payout_date', '')::date;

        IF v_gateway_fee IS NULL OR v_gateway_fee < 0
            OR v_net_amount IS NULL OR v_net_amount < 0
            OR v_payout_status IS NULL
            OR v_payout_status NOT IN ('No aplica', 'Por cobrar', 'Recibido') THEN
            RAISE EXCEPTION 'Los datos financieros del pedido no son válidos.'
                USING ERRCODE = '22023';
        END IF;

        UPDATE public.orders
        SET
            status = p_status,
            gateway_fee = v_gateway_fee,
            net_amount = v_net_amount,
            payout_status = v_payout_status,
            expected_payout_date = v_expected_payout_date,
            payout_date = v_payout_date
        WHERE orders.id = p_order_id
        RETURNING orders.* INTO v_order;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'No se pudo actualizar el estado del pedido.'
                USING ERRCODE = '42501';
        END IF;
    END IF;

    RETURN NEXT v_order;
END;
$function$;

REVOKE ALL ON FUNCTION public.update_order_status_atomic(uuid, text, jsonb)
    FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_order_status_atomic(uuid, text, jsonb)
    TO authenticated;
