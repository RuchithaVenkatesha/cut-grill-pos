export const businessTypes = {
  restaurant: {
    name: "Restaurant",
    title: "From the first table to the final bill.",
    description: "Bring your dining room, kitchen, and optional bar together. Try a service with sample dishes, tables, and orders.",
    suits: "Restaurants, cafés, bakeries, bars, delis, takeaways, and food trucks",
    features: [
      { title: "Table orders", description: "Add or remove tables, choose a table, and build its order.", tab: "orders", action: "Try table orders" },
      { title: "Menu & inventory", description: "Customize dish names, categories, prices, and available quantities.", tab: "inventory", action: "Try menu & pricing" },
      { title: "Kitchen tickets", description: "Send an order to the kitchen and move its ticket from new to ready.", tab: "kitchen", action: "Try kitchen tickets" },
      { title: "Checkout", description: "Review an order and complete a sample cash or card checkout.", tab: "orders", action: "Try checkout" },
    ],
  },
  store: {
    name: "Grocery Store",
    title: "Keep your shelves and checkout in sync.",
    description: "Explore a counter built around your products. Browse categories, customize stock and prices, and try a sample sale.",
    suits: "Grocery stores, supermarkets, convenience stores, produce shops, and specialty retail",
    features: [
      { title: "Product categories", description: "Browse a categorized catalog and add products to a shopping basket.", tab: "orders", action: "Try the product catalog" },
      { title: "Stock & pricing", description: "Edit product names, categories, prices, and stock quantities.", tab: "inventory", action: "Try inventory" },
      { title: "Your own catalog", description: "Add a sample product and choose the category that suits your shop.", tab: "inventory", action: "Try adding a product" },
      { title: "Checkout", description: "Adjust basket quantities and complete a sample cash or card sale.", tab: "orders", action: "Try checkout" },
    ],
  },
};

export const suitedBusinesses = ["Restaurants", "Cafés", "Bars & pubs", "Bakeries", "Delis & takeaways", "Food trucks", "Grocery stores", "Supermarkets", "Convenience stores", "Produce shops", "Specialty retail"];
