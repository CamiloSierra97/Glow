import useOrdersPageController from "../hooks/useOrdersPageController";
import OrdersPageView from "./OrdersPageView";

export default function OrdersPage({ preselectedCustomer }) {
    const page = useOrdersPageController(preselectedCustomer);
    return <OrdersPageView page={page} />;
}
