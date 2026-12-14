import { supabaseRest } from "../../lib/supabaseApi";

const EMPTY_LABEL = "No proporciona";

export function isMissingValue(value) {
    return (
        !value ||
        String(value).trim() === "" ||
        String(value).trim().toLowerCase() === EMPTY_LABEL.toLowerCase()
    );
}

export function hasIncompleteCustomerData(customer) {
    if (!customer) return false;
    return [
        customer.document_id,
        customer.phone,
        customer.email,
        customer.city,
        customer.address,
    ].some(isMissingValue);
}

export async function softDeleteCustomer(customerId) {
    const { data } = await supabaseRest.patch(
        "/customers",
        { deleted: true },
        {
            params: { id: `eq.${customerId}` },
            headers: { Prefer: "return=representation" },
        }
    );
    return Array.isArray(data) ? data[0] : data;
}