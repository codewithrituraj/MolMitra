export interface PricePoint {
  date: string;
  price: number;
}

export interface DemoProduct {
  id: string;
  title: string;
  brand: string;
  category: "Laptops" | "Smartphones" | "Audio" | "Appliances" | "Displays";
  storeName: string;
  url: string;
  currentPrice: number;
  previousPrice: number;
  lowestPrice90d: number;
  highestPrice90d: number;
  averagePrice90d: number;
  history: PricePoint[];
  isDemoData: true;
}

export interface DemoAlert {
  id: string;
  productId: string;
  targetPrice: number;
  active: boolean;
  createdAt: string;
  isDemoData: true;
}

export interface DemoNotification {
  id: string;
  productId: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  type: "drop" | "info";
  isDemoData: true;
}

export const DEMO_PRODUCTS: DemoProduct[] = [
  {
    id: "macbook-air-m3-13",
    title: "MacBook Air 13-inch (M3, 16GB, 512GB)",
    brand: "Apple",
    category: "Laptops",
    storeName: "Amazon India",
    url: "https://www.amazon.in/dp/demo-macbook-air-m3",
    currentPrice: 124999,
    previousPrice: 134900,
    lowestPrice90d: 119999,
    highestPrice90d: 139900,
    averagePrice90d: 129450,
    history: [
      { date: "Oct 01", price: 139900 },
      { date: "Oct 15", price: 136900 },
      { date: "Nov 01", price: 129999 },
      { date: "Nov 15", price: 119999 },
      { date: "Dec 01", price: 134900 },
      { date: "Dec 15", price: 127900 },
      { date: "Dec 28", price: 124999 },
    ],
    isDemoData: true,
  },
  {
    id: "sony-wh1000xm5",
    title: "Sony WH-1000XM5 Wireless Noise Cancelling Headphones",
    brand: "Sony",
    category: "Audio",
    storeName: "Flipkart",
    url: "https://www.flipkart.com/demo-sony-wh1000xm5",
    currentPrice: 24990,
    previousPrice: 27990,
    lowestPrice90d: 23490,
    highestPrice90d: 29990,
    averagePrice90d: 26800,
    history: [
      { date: "Oct 01", price: 29990 },
      { date: "Oct 15", price: 28990 },
      { date: "Nov 01", price: 25990 },
      { date: "Nov 15", price: 23490 },
      { date: "Dec 01", price: 27990 },
      { date: "Dec 15", price: 26490 },
      { date: "Dec 28", price: 24990 },
    ],
    isDemoData: true,
  },
  {
    id: "samsung-s24-256",
    title: "Samsung Galaxy S24 5G (256GB, Onyx Black)",
    brand: "Samsung",
    category: "Smartphones",
    storeName: "Croma",
    url: "https://www.croma.com/demo-galaxy-s24",
    currentPrice: 72999,
    previousPrice: 69999,
    lowestPrice90d: 66999,
    highestPrice90d: 79999,
    averagePrice90d: 71800,
    history: [
      { date: "Oct 01", price: 79999 },
      { date: "Oct 15", price: 74999 },
      { date: "Nov 01", price: 66999 },
      { date: "Nov 15", price: 68999 },
      { date: "Dec 01", price: 69999 },
      { date: "Dec 15", price: 71999 },
      { date: "Dec 28", price: 72999 },
    ],
    isDemoData: true,
  },
  {
    id: "lg-ultragear-27",
    title: "LG UltraGear 27-inch QHD 165Hz IPS Monitor",
    brand: "LG",
    category: "Displays",
    storeName: "Amazon India",
    url: "https://www.amazon.in/dp/demo-lg-ultragear-27",
    currentPrice: 21499,
    previousPrice: 21499,
    lowestPrice90d: 19999,
    highestPrice90d: 24999,
    averagePrice90d: 22100,
    history: [
      { date: "Oct 01", price: 24999 },
      { date: "Oct 15", price: 23499 },
      { date: "Nov 01", price: 21999 },
      { date: "Nov 15", price: 19999 },
      { date: "Dec 01", price: 21499 },
      { date: "Dec 15", price: 21499 },
      { date: "Dec 28", price: 21499 },
    ],
    isDemoData: true,
  },
  {
    id: "dyson-v8-absolute",
    title: "Dyson V8 Absolute Cordless Vacuum Cleaner",
    brand: "Dyson",
    category: "Appliances",
    storeName: "Tata CLiQ",
    url: "https://www.tatacliq.com/demo-dyson-v8",
    currentPrice: 29900,
    previousPrice: 32900,
    lowestPrice90d: 28900,
    highestPrice90d: 36900,
    averagePrice90d: 32400,
    history: [
      { date: "Oct 01", price: 36900 },
      { date: "Oct 15", price: 34900 },
      { date: "Nov 01", price: 31900 },
      { date: "Nov 15", price: 28900 },
      { date: "Dec 01", price: 32900 },
      { date: "Dec 15", price: 31400 },
      { date: "Dec 28", price: 29900 },
    ],
    isDemoData: true,
  },
  {
    id: "oneplus-13-256",
    title: "OnePlus 13 5G (12GB RAM, 256GB)",
    brand: "OnePlus",
    category: "Smartphones",
    storeName: "Reliance Digital",
    url: "https://www.reliancedigital.in/demo-oneplus-13",
    currentPrice: 64999,
    previousPrice: 67999,
    lowestPrice90d: 62999,
    highestPrice90d: 69999,
    averagePrice90d: 66200,
    history: [
      { date: "Oct 01", price: 69999 },
      { date: "Oct 15", price: 68999 },
      { date: "Nov 01", price: 65999 },
      { date: "Nov 15", price: 62999 },
      { date: "Dec 01", price: 67999 },
      { date: "Dec 15", price: 65999 },
      { date: "Dec 28", price: 64999 },
    ],
    isDemoData: true,
  },
];

export const INITIAL_WATCHLIST_IDS: string[] = [
  "macbook-air-m3-13",
  "sony-wh1000xm5",
  "samsung-s24-256",
];

export const INITIAL_DEMO_ALERTS: DemoAlert[] = [
  {
    id: "alert-1",
    productId: "macbook-air-m3-13",
    targetPrice: 120000,
    active: true,
    createdAt: "2026-12-10",
    isDemoData: true,
  },
  {
    id: "alert-2",
    productId: "sony-wh1000xm5",
    targetPrice: 24000,
    active: true,
    createdAt: "2026-12-14",
    isDemoData: true,
  },
];

export const INITIAL_DEMO_NOTIFICATIONS: DemoNotification[] = [
  {
    id: "notif-1",
    productId: "macbook-air-m3-13",
    title: "Price dropped by ₹9,901",
    message: "MacBook Air 13-inch (M3) is now ₹1,24,999 on Amazon India (down from ₹1,34,900).",
    timestamp: "2 hours ago",
    read: false,
    type: "drop",
    isDemoData: true,
  },
  {
    id: "notif-2",
    productId: "sony-wh1000xm5",
    title: "Price dropped by ₹3,000",
    message: "Sony WH-1000XM5 is now ₹24,990 on Flipkart, ₹990 above your target.",
    timestamp: "Yesterday",
    read: false,
    type: "drop",
    isDemoData: true,
  },
  {
    id: "notif-3",
    productId: "dyson-v8-absolute",
    title: "Weekly price summary ready",
    message: "Dyson V8 Absolute is ₹2,500 below its 90-day average of ₹32,400.",
    timestamp: "3 days ago",
    read: true,
    type: "info",
    isDemoData: true,
  },
];
