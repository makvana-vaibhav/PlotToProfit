import {
  Banknote, Boxes, Building2, ChartColumn, ClipboardCheck, FileText, HandCoins, HardHat, House,
  LayoutDashboard, LandPlot, Menu, PackageOpen, Receipt, UsersRound, Wallet
} from "lucide-react";

// The menu of each role. components/AppLayout.jsx draws it:
// down the left side on computers, and as tab buttons at the bottom on phones and tablets.
//
//   home    - where the logo goes
//   profile - where the avatar (and name) goes
//   groups  - the side menu, in groups. A group's name is shown above it (none for the first group).
//             A link is lit up on its own page and on the pages listed in "also".
//   tabs    - the bottom bar on phones, 5 at most.

export const BUILDER_MENU = {
  home: "/builder",
  profile: "/profile",
  groups: [
    { links: [
      { label: "Dashboard", icon: LayoutDashboard, to: "/builder", end: true },
      { label: "Projects", icon: Building2, to: "/builder/projects", also: ["/builder/units"] }
    ] },
    { name: "Planning", links: [
      { label: "Quotations", icon: FileText, to: "/builder/quotations" }
    ] },
    { name: "Site costs", links: [
      { label: "Purchases", icon: PackageOpen, to: "/builder/purchases" },
      { label: "Expenses", icon: Receipt, to: "/builder/expenses" },
      { label: "Materials", icon: Boxes, to: "/builder/materials" }
    ] },
    { name: "Labour", links: [
      { label: "Workers", icon: HardHat, to: "/builder/workers" },
      { label: "Attendance", icon: ClipboardCheck, to: "/builder/attendance" },
      { label: "Wages", icon: Wallet, to: "/builder/wages" }
    ] },
    { name: "Selling", links: [
      { label: "Sales", icon: HandCoins, to: "/builder/sales" },
      { label: "Reports", icon: ChartColumn, to: "/builder/reports" }
    ] },
    { name: "Settings", links: [
      { label: "Users", icon: UsersRound, to: "/builder/users" }
    ] }
  ],
  // Costs, reports and settings are under "More" on a phone (pages/builder/More.jsx).
  tabs: [
    { label: "Home", icon: House, to: "/builder", end: true },
    { label: "Projects", icon: Building2, to: "/builder/projects", also: ["/builder/units"] },
    { label: "Workers", icon: HardHat, to: "/builder/workers", also: ["/builder/attendance", "/builder/wages"] },
    { label: "Sales", icon: HandCoins, to: "/builder/sales" },
    { label: "More", icon: Menu, to: "/builder/more", also: [
      "/builder/quotations", "/builder/purchases", "/builder/expenses", "/builder/materials", "/builder/reports", "/builder/users", "/profile"
    ] }
  ]
};

// The four jobs a supervisor does on site. Used for the menu and the big buttons on the home screen.
export const SUPERVISOR_JOBS = [
  { label: "Attendance", icon: ClipboardCheck, to: "/supervisor/attendance", text: "Present, half day or absent" },
  { label: "Purchase", icon: PackageOpen, to: "/supervisor/purchase", text: "Material that came to site" },
  { label: "Expense", icon: Receipt, to: "/supervisor/expense", text: "Transport, labour contract, bills" },
  { label: "Advance", icon: Banknote, to: "/supervisor/advance", text: "Cash given to a worker" }
];

export const SUPERVISOR_MENU = {
  home: "/supervisor",
  profile: "/profile",
  groups: [
    { links: [
      { label: "Home", icon: House, to: "/supervisor", end: true },
      ...SUPERVISOR_JOBS,
      { label: "My project", icon: LandPlot, to: "/supervisor/project" }
    ] }
  ],
  tabs: [
    { label: "Home", icon: House, to: "/supervisor", end: true, also: ["/supervisor/project", "/profile"] },
    ...SUPERVISOR_JOBS
  ]
};

export function menuFor(role) {
  return role === "Builder" ? BUILDER_MENU : SUPERVISOR_MENU;
}
