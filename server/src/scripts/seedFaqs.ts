import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import Faq from '../models/Faq';

// Load env vars
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const faqsData = [
  {
    "question": "How do I add a new product?",
    "answer": "Go to the 'Products' section from the sidebar and click on the 'Add Product' button. Fill in the details like name, category, and price, then save.",
    "intent": "add_product",
    "category": "Product Management"
  },
  {
    "question": "How to add product?",
    "answer": "Go to the 'Products' section from the sidebar and click on the 'Add Product' button. Fill in the details like name, category, and price, then save.",
    "intent": "add_product",
    "category": "Product Management"
  },
  {
    "question": "How do I create a new product?",
    "answer": "Go to the 'Products' section from the sidebar and click on the 'Add Product' button. Fill in the details like name, category, and price, then save.",
    "intent": "add_product",
    "category": "Product Management"
  },
  {
    "question": "How can I edit an existing product's details?",
    "answer": "Navigate to the 'Products' page, find the product you want to modify, and click the 'Edit' icon next to it to update its details.",
    "intent": "edit_product",
    "category": "Product Management"
  },
  {
    "question": "Can I bulk import products?",
    "answer": "Yes, you can import products in bulk by going to the 'Products' page and clicking 'Import'. You will need to upload a CSV file matching our template.",
    "intent": "import_products",
    "category": "Product Management"
  },
  {
    "question": "How do I delete a product?",
    "answer": "To delete a product, go to the 'Products' list, click the trash bin icon next to the product. Note that products with active stock or transaction history might only be deactivated.",
    "intent": "delete_product",
    "category": "Product Management"
  },
  {
    "question": "How to categorize products?",
    "answer": "When adding or editing a product, you can select an existing category from the dropdown or create a new one under 'Categories' in the main menu.",
    "intent": "categorize_product",
    "category": "Product Management"
  },
  {
    "question": "Why can't I see the product I just added?",
    "answer": "Please ensure you have saved the product and it is marked as 'Active'. Also, check if there are any active filters hiding it in the 'Products' list.",
    "intent": "troubleshoot_product_visibility",
    "category": "Product Management"
  },
  {
    "question": "How can I check low stock items?",
    "answer": "You can view low stock items from the dashboard under the alerts section or filter products by stock level.",
    "intent": "check_low_stock",
    "category": "Stock Management"
  },
  {
    "question": "How do I update the stock quantity for a product like 'Wireless Mouse'?",
    "answer": "You can manually adjust the stock by going to the 'Inventory Adjustment' section, selecting the product, and entering the new stock level.",
    "intent": "adjust_stock",
    "category": "Stock Management"
  },
  {
    "question": "What is the difference between physical stock and available stock?",
    "answer": "Physical stock is the total items in your warehouse, while available stock subtracts items that are already committed to pending sales orders.",
    "intent": "explain_stock_types",
    "category": "Stock Management"
  },
  {
    "question": "How do I transfer stock between warehouses?",
    "answer": "Navigate to 'Stock Transfers', select the source and destination warehouses, choose the items and quantities, and click 'Transfer'.",
    "intent": "transfer_stock",
    "category": "Stock Management"
  },
  {
    "question": "Why is my stock level showing a negative number?",
    "answer": "Negative stock usually occurs if sales are processed before purchase receipts are entered. Please check your recent orders and incoming stock.",
    "intent": "troubleshoot_negative_stock",
    "category": "Stock Management"
  },
  {
    "question": "How do I track stock by batch or expiry date?",
    "answer": "Enable 'Batch Tracking' in system settings. When receiving stock, you will be prompted to enter the batch number and expiry date.",
    "intent": "track_batch_expiry",
    "category": "Stock Management"
  },
  {
    "question": "How do I create a new sales order?",
    "answer": "Go to 'Orders' > 'Create Order'. Select the customer, add the products like 'Dell Monitor' or 'Keyboard', specify quantities, and confirm the order.",
    "intent": "create_sales_order",
    "category": "Orders & Sales"
  },
  {
    "question": "Can I apply a discount to a specific order?",
    "answer": "Yes, while creating or editing an order, you can apply a percentage or flat discount in the 'Discount' field before finalizing.",
    "intent": "apply_discount",
    "category": "Orders & Sales"
  },
  {
    "question": "How do I check the status of an order?",
    "answer": "Go to the 'Orders' section. You can see the status (e.g., Pending, Shipped, Delivered) next to each order or use the search bar to find a specific order ID.",
    "intent": "check_order_status",
    "category": "Orders & Sales"
  },
  {
    "question": "What should I do if an order fails to process?",
    "answer": "Check if you have sufficient stock for the items. If stock is available and it still fails, please check your payment gateway settings or contact support.",
    "intent": "troubleshoot_failed_order",
    "category": "Orders & Sales"
  },
  {
    "question": "How do I print an invoice for an order?",
    "answer": "Open the specific order details page and click the 'Print Invoice' or 'Download PDF' button at the top right.",
    "intent": "print_invoice",
    "category": "Orders & Sales"
  },
  {
    "question": "How to cancel a pending sales order?",
    "answer": "Go to the order details page and click 'Cancel Order'. This will release the committed stock back to your available inventory.",
    "intent": "cancel_order",
    "category": "Orders & Sales"
  },
  {
    "question": "How do I create a purchase order?",
    "answer": "Navigate to 'Purchases' > 'Create PO'. Select a supplier, add the required items and quantities, and send the PO.",
    "intent": "create_purchase_order",
    "category": "Purchase & Suppliers"
  },
  {
    "question": "How can I add a new supplier like 'TechCorp'?",
    "answer": "Go to 'Suppliers' from the main menu, click 'Add Supplier', enter their contact and payment details, and save.",
    "intent": "add_supplier",
    "category": "Purchase & Suppliers"
  },
  {
    "question": "How do I record received stock from a purchase order?",
    "answer": "Open the purchase order and click 'Receive Items'. You can receive the full amount or a partial delivery. This will automatically update your stock levels.",
    "intent": "receive_purchase_order",
    "category": "Purchase & Suppliers"
  },
  {
    "question": "Can I track partial shipments from suppliers?",
    "answer": "Yes, when receiving items against a PO, enter the exact quantity received. The PO will remain in 'Partially Received' status until all items arrive.",
    "intent": "track_partial_shipment",
    "category": "Purchase & Suppliers"
  },
  {
    "question": "How do I view my purchase history?",
    "answer": "Go to the 'Purchases' section to see all past and current purchase orders, which you can filter by date, supplier, or status.",
    "intent": "view_purchase_history",
    "category": "Purchase & Suppliers"
  },
  {
    "question": "How do I manage supplier payments?",
    "answer": "In the 'Purchases' module, open the invoiced purchase order and click 'Add Payment' to record the amount paid and payment method.",
    "intent": "manage_supplier_payments",
    "category": "Purchase & Suppliers"
  },
  {
    "question": "How do I process a customer return?",
    "answer": "Go to 'Returns', click 'New Return', select the original sales order, specify the items and quantities being returned, and choose whether to restock them.",
    "intent": "process_customer_return",
    "category": "Returns & Damages"
  },
  {
    "question": "How do I record damaged stock?",
    "answer": "Use the 'Inventory Adjustment' tool. Select 'Damage' or 'Shrinkage' as the reason, select the item, and enter the quantity to be deducted.",
    "intent": "record_damage",
    "category": "Returns & Damages"
  },
  {
    "question": "How do I return items to a supplier?",
    "answer": "Navigate to 'Purchases' > 'Purchase Returns', create a new return against the original purchase order, and specify the items to send back.",
    "intent": "process_supplier_return",
    "category": "Returns & Damages"
  },
  {
    "question": "Will processing a return automatically update my stock?",
    "answer": "Yes, if you select 'Restock Item' during a customer return, the quantity will be added back to your available stock.",
    "intent": "return_stock_update",
    "category": "Returns & Damages"
  },
  {
    "question": "How do I generate a report for damaged items?",
    "answer": "Go to 'Reports' > 'Adjustment Report' and filter the reason by 'Damage' to see all damaged items within a specific date range.",
    "intent": "report_damaged_items",
    "category": "Returns & Damages"
  },
  {
    "question": "What if a returned item is defective and can't be restocked?",
    "answer": "Process the return without selecting the 'Restock' option. You may then need to create a separate damage log depending on your workflow.",
    "intent": "handle_defective_return",
    "category": "Returns & Damages"
  },
  {
    "question": "How do I generate a sales report for this month?",
    "answer": "Go to 'Reports' > 'Sales Report', set the date range to 'This Month', and click 'Generate'. You can export this to PDF or Excel.",
    "intent": "generate_sales_report",
    "category": "Reports & Analytics"
  },
  {
    "question": "Can I see which products are my best sellers?",
    "answer": "Yes, view the 'Top Products' widget on your dashboard or generate an 'Item Sales Report' sorted by quantity sold.",
    "intent": "view_best_sellers",
    "category": "Reports & Analytics"
  },
  {
    "question": "How do I check my current inventory valuation?",
    "answer": "Navigate to 'Reports' > 'Inventory Valuation'. This will show the total value of your stock based on average cost or FIFO methods.",
    "intent": "check_inventory_valuation",
    "category": "Reports & Analytics"
  },
  {
    "question": "Is there a report for supplier performance?",
    "answer": "Yes, you can check the 'Supplier Report' to see fulfillment rates, average delivery times, and total purchase volumes per supplier.",
    "intent": "supplier_performance_report",
    "category": "Reports & Analytics"
  },
  {
    "question": "How do I export my inventory list?",
    "answer": "Go to the 'Products' page and click 'Export'. You can choose to export all products or just the current filtered view to a CSV file.",
    "intent": "export_inventory",
    "category": "Reports & Analytics"
  },
  {
    "question": "Why are my sales numbers not updating in the reports?",
    "answer": "Reports might be cached or require a manual refresh. Click the 'Refresh' button. Also ensure that the relevant orders have a 'Completed' status.",
    "intent": "troubleshoot_report_data",
    "category": "Reports & Analytics"
  },
  {
    "question": "How do I set up low stock alerts?",
    "answer": "Go to 'Settings' > 'Notifications', and enable 'Low Stock Alerts'. You can set the minimum stock threshold for each product individually or globally.",
    "intent": "setup_stock_alerts",
    "category": "Alerts & Notifications"
  },
  {
    "question": "Will I get notified when a purchase order is delayed?",
    "answer": "Yes, if a PO passes its expected delivery date, you will see an alert on your dashboard and receive an email notification if enabled.",
    "intent": "delayed_po_alert",
    "category": "Alerts & Notifications"
  },
  {
    "question": "Can I receive daily summary emails?",
    "answer": "Yes, go to your profile settings and check the box for 'Daily Summary Email' to receive an overview of sales, stock alerts, and pending orders.",
    "intent": "daily_summary_emails",
    "category": "Alerts & Notifications"
  },
  {
    "question": "How do I clear notifications from my dashboard?",
    "answer": "Click the bell icon on the top right and click 'Mark all as read', or dismiss individual alerts by clicking the 'X' next to them.",
    "intent": "clear_notifications",
    "category": "Alerts & Notifications"
  },
  {
    "question": "Why am I not receiving email alerts?",
    "answer": "Please verify your email address in your profile settings. Also, check your spam folder or ask your admin to ensure the SMTP settings are correctly configured.",
    "intent": "troubleshoot_email_alerts",
    "category": "Alerts & Notifications"
  },
  {
    "question": "How do I add a new staff member to the system?",
    "answer": "Admins can go to 'Settings' > 'Users', click 'Add User', enter their details, and assign them a role like 'Manager' or 'Cashier'.",
    "intent": "add_user",
    "category": "User Roles (Admin/Staff)"
  },
  {
    "question": "What is the difference between Admin and Staff roles?",
    "answer": "Admins have full access, including settings, financial reports, and user management. Staff roles usually have restricted access, such as only processing sales or viewing stock.",
    "intent": "explain_roles",
    "category": "User Roles (Admin/Staff)"
  },
  {
    "question": "Can I restrict a user from seeing profit margins?",
    "answer": "Yes, edit the user's role permissions under 'Settings' > 'Roles' and uncheck the 'View Financials' or 'View Costs' permission.",
    "intent": "restrict_user_permissions",
    "category": "User Roles (Admin/Staff)"
  },
  {
    "question": "How do I reset a user's password?",
    "answer": "Go to 'Users', find the specific user, and click 'Reset Password'. A temporary password link will be sent to their email.",
    "intent": "reset_user_password",
    "category": "User Roles (Admin/Staff)"
  },
  {
    "question": "How can I track which user made a stock adjustment?",
    "answer": "Every stock change is logged. Go to 'Reports' > 'Audit Log' or view the specific item's 'Stock Ledger' to see the user responsible for the change.",
    "intent": "track_user_activity",
    "category": "User Roles (Admin/Staff)"
  },
  {
    "question": "What information is shown on the main dashboard?",
    "answer": "The dashboard provides an overview of total sales, total orders, low stock items, top-selling products, and recent activities for a quick snapshot of your business.",
    "intent": "dashboard_overview",
    "category": "Dashboard & KPIs"
  },
  {
    "question": "How do I customize my dashboard widgets?",
    "answer": "Click the 'Customize' or gear icon on your dashboard. You can drag and drop widgets, or hide the ones you don't need.",
    "intent": "customize_dashboard",
    "category": "Dashboard & KPIs"
  },
  {
    "question": "How is 'Total Revenue' calculated on the dashboard?",
    "answer": "Total revenue is the sum of all completed sales orders within the selected time period, excluding taxes and discounts.",
    "intent": "calculate_revenue",
    "category": "Dashboard & KPIs"
  },
  {
    "question": "Why is my 'Pending Orders' count so high?",
    "answer": "This indicates that many orders have been created but not yet marked as 'Shipped' or 'Completed'. You can click the metric to view the specific orders.",
    "intent": "explain_pending_orders",
    "category": "Dashboard & KPIs"
  },
  {
    "question": "Can I view the dashboard data for yesterday?",
    "answer": "Yes, use the date filter at the top of the dashboard to switch the view between 'Today', 'Yesterday', 'Last 7 Days', or a custom range.",
    "intent": "filter_dashboard_date",
    "category": "Dashboard & KPIs"
  },
  {
    "question": "How do I change my account password?",
    "answer": "Click on your profile picture at the top right, go to 'My Profile', select 'Change Password', and follow the prompts.",
    "intent": "change_own_password",
    "category": "System Usage Help"
  },
  {
    "question": "Does the system work on mobile devices?",
    "answer": "Yes, our inventory system is fully responsive and can be accessed via the web browser on your smartphone or tablet.",
    "intent": "mobile_compatibility",
    "category": "System Usage Help"
  },
  {
    "question": "How do I change the system currency?",
    "answer": "Admins can change the default currency by going to 'Settings' > 'General Settings' and selecting your preferred currency (e.g., NPR) from the currency dropdown.",
    "intent": "change_currency",
    "category": "System Usage Help"
  },
  {
    "question": "What should I do if the system is running slow?",
    "answer": "Try clearing your browser cache or checking your internet connection. If the issue persists, contact our technical support team.",
    "intent": "troubleshoot_slow_system",
    "category": "System Usage Help"
  },
  {
    "question": "Is there a dark mode option?",
    "answer": "Yes! Click on your profile icon or the theme toggle button in the navigation bar to switch between light and dark modes.",
    "intent": "toggle_dark_mode",
    "category": "System Usage Help"
  },
  {
    "question": "How do I backup my inventory data?",
    "answer": "The system automatically backs up data daily to the cloud. However, you can also perform manual exports of your data from the 'Reports' module at any time.",
    "intent": "backup_data",
    "category": "System Usage Help"
  },
  {
    "question": "Where can I find the API documentation?",
    "answer": "API documentation for integrating with other tools can be found under 'Settings' > 'Developer API' or in our online help center.",
    "intent": "find_api_docs",
    "category": "System Usage Help"
  }
];

const seedDB = async () => {
  try {
    const mongoURI = process.env.MONGO_URI || 'mongodb://localhost:27017/inventory-management';
    console.log('Connecting to MongoDB...', mongoURI);
    await mongoose.connect(mongoURI);
    console.log('Connected!');

    console.log('Clearing old FAQs...');
    await Faq.deleteMany({});
    
    console.log('Inserting new FAQs...');
    await Faq.insertMany(faqsData);
    
    console.log('FAQs successfully seeded!');
    process.exit(0);
  } catch (error) {
    console.error('Error seeding FAQs:', error);
    process.exit(1);
  }
};

seedDB();
