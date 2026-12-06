export const businessTypes = {
  restaurant: {
    name: "Restaurant",
    title: "From the first table to the final bill.",
    description: "Bring your dining room, kitchen, and optional bar together. Try a service with sample dishes, tables, and orders.",
    suits: "Restaurants, cafés, bakeries, bars, delis, takeaways, and food trucks",
    features: [
      { title: "Dining room & table orders", description: "Design your floor with tables and seating. Click a table to take its order and track service status.", tab: "room", action: "Explore the dining room" },
      { title: "Menu View & online pickup", description: "Browse appetizers, main courses, desserts, kids’ dishes, and drinks. Place a sample pickup order for the kitchen.", tab: "menu", action: "Try online pickup" },
      { title: "Menu & inventory", description: "Browse dish pictures, add or remove items, and save changes to prices and stock.", tab: "inventory", action: "Try menu & pricing" },
      { title: "Kitchen tickets", description: "Send an order to the kitchen and move its ticket from new to ready.", tab: "kitchen", action: "Try kitchen tickets" },
      { title: "Checkout & tips", description: "Settle a table bill or collect a pickup order. Card is selected by default, with an optional tip after payment.", tab: "room", action: "Try checkout" },
    ],
  },
  store: {
    name: "Grocery Store",
    title: "Keep your shelves and checkout in sync.",
    description: "Explore a counter built around your products. Browse categories, customize stock and prices, and try a sample sale.",
    suits: "Grocery stores, supermarkets, convenience stores, produce shops, and specialty retail",
    features: [
      { title: "Product categories", description: "Browse 36 pictured groceries across produce, dairy, bakery, pantry, beverages, and household essentials.", tab: "orders", action: "Try the product catalog" },
      { title: "Stock & pricing", description: "Edit product names, categories, prices, and stock quantities.", tab: "inventory", action: "Try inventory" },
      { title: "Your own catalog", description: "Add or remove products, choose pictures, and save prices to update the checkout catalog.", tab: "inventory", action: "Try adding a product" },
      { title: "Checkout & tips", description: "Try card checkout, followed by an optional tip. The tipping flow can be customized for your store.", tab: "orders", action: "Try checkout" },
    ],
  },
};

export const suitedBusinesses = ["Restaurants", "Cafés", "Bars & pubs", "Bakeries", "Delis & takeaways", "Food trucks", "Grocery stores", "Supermarkets", "Convenience stores", "Produce shops", "Specialty retail"];
