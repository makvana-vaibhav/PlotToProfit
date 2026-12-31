import {
  Boxes, Building2, ChartColumn, ClipboardCheck, HandCoins, HardHat, House, Landmark,
  LayoutDashboard, LandPlot, Menu, PackageOpen, Receipt, Stamp, UsersRound, Wallet
} from "lucide-react";

// The menu of each role. components/AppLayout.jsx draws it:
// down the left side on computers, and as tab buttons at the bottom on phones and tablets.
//
//   home    - where the logo goes
//   profile - where the avatar (and name) goes
//   groups  - the side menu, in groups. A group's name is shown above it (none for the first group).
//             A link is lit up on its own page and on the pages listed in "also".
//             "text" says what the page is for, on the phone's "More" page.
//   tabs    - the bottom bar on phones, 5 at most. What has no tab is under "More" (pages/builder/More.jsx).

export const BUILDER_MENU = {
  home: "/builder",
  profile: "/profile",
  groups: [
    // The order of the work: buy land, plan a project on it, get the approvals
    { links: [
      { label: "Dashboard", icon: LayoutDashboard, to: "/builder", end: true },
      { label: "Land", icon: LandPlot, to: "/builder/lands" },
      { label: "Projects", icon: Building2, to: "/builder/projects", also: ["/builder/units"] },
      { label: "Approvals", icon: Stamp, to: "/builder/approvals", text: "Government permissions: what is done, waiting or running out" }
    ] },
    { name: "Site costs", links: [
      { label: "Purchases", icon: PackageOpen, to: "/builder/purchases", text: "Material bought, with quantity and rate" },
      { label: "Expenses", icon: Receipt, to: "/builder/expenses", text: "Transport, contracts, fees and bills" },
      { label: "Materials", icon: Boxes, to: "/builder/materials", text: "Cement, bricks, sand… and how each is measured" }
    ] },
    { name: "Labour", links: [
      { label: "Workers", icon: HardHat, to: "/builder/workers", text: "Everyone on site, with their daily wage" },
      { label: "Attendance", icon: ClipboardCheck, to: "/builder/attendance", text: "Mark the workers of a project for a day" },
      { label: "Wages", icon: Wallet, to: "/builder/wages", text: "Earned, paid and balance; pay a worker" }
    ] },
    { name: "Money", links: [
      { label: "Sales", icon: HandCoins, to: "/builder/sales" },
      { label: "Funds", icon: Landmark, to: "/builder/funds", text: "Cash in hand, your own money and loans" },
      { label: "Reports", icon: ChartColumn, to: "/builder/reports", text: "Cost, profit, cash and dues; print or export" }
    ] },
    { name: "Settings", links: [
      { label: "Users", icon: UsersRound, to: "/builder/users", text: "Logins for your accountant and supervisors" }
    ] }
  ],
  tabs: [
    { label: "Home", icon: House, to: "/builder", end: true },
    { label: "Land", icon: LandPlot, to: "/builder/lands" },
    { label: "Projects", icon: Building2, to: "/builder/projects", also: ["/builder/units"] },
    { label: "Sales", icon: HandCoins, to: "/builder/sales" },
    { label: "More", icon: Menu, to: "/builder/more", also: [
      "/builder/approvals", "/builder/purchases", "/builder/expenses", "/builder/materials", "/builder/workers",
      "/builder/attendance", "/builder/wages", "/builder/funds", "/builder/reports", "/builder/users", "/profile"
    ] }
  ]
};

// The accountant enters the money and never sees profit. Their daily work comes first.
export const ACCOUNTANT_MENU = {
  home: "/accountant",
  profile: "/profile",
  groups: [
    { links: [{ label: "Home", icon: House, to: "/accountant", end: true }] },
    { name: "Money out", links: [
      { label: "Purchases", icon: PackageOpen, to: "/accountant/purchases" },
      { label: "Expenses", icon: Receipt, to: "/accountant/expenses" },
      { label: "Wages", icon: Wallet, to: "/accountant/wages", text: "Earned, paid and balance; pay a worker" }
    ] },
    { name: "Money in", links: [
      { label: "Sales", icon: HandCoins, to: "/accountant/sales" },
      { label: "Funds", icon: Landmark, to: "/accountant/funds", text: "Cash in hand, own money and loans" }
    ] },
    { name: "Records", links: [
      { label: "Approvals", icon: Stamp, to: "/accountant/approvals", text: "Government permissions and their papers" },
      { label: "Projects", icon: Building2, to: "/accountant/projects", also: ["/accountant/units"], text: "Buildings, units and what they cost" },
      { label: "Land", icon: LandPlot, to: "/accountant/lands", text: "Each land and its papers" }
    ] },
    { name: "Look up", links: [
      { label: "Workers", icon: HardHat, to: "/accountant/workers", text: "Days worked and payments of each worker" },
      { label: "Attendance", icon: ClipboardCheck, to: "/accountant/attendance", text: "Who worked on which day" },
      { label: "Materials", icon: Boxes, to: "/accountant/materials", text: "The list purchases pick from" },
      { label: "Reports", icon: ChartColumn, to: "/accountant/reports", text: "Cash, materials and dues; print or export" }
    ] }
  ],
  tabs: [
    { label: "Home", icon: House, to: "/accountant", end: true },
    { label: "Purchases", icon: PackageOpen, to: "/accountant/purchases" },
    { label: "Expenses", icon: Receipt, to: "/accountant/expenses" },
    { label: "Sales", icon: HandCoins, to: "/accountant/sales" },
    { label: "More", icon: Menu, to: "/accountant/more", also: [
      "/accountant/wages", "/accountant/funds", "/accountant/approvals", "/accountant/projects", "/accountant/units", "/accountant/lands",
      "/accountant/workers", "/accountant/attendance", "/accountant/materials", "/accountant/reports", "/profile"
    ] }
  ]
};

// What a supervisor does on site. Used for the menu and the big buttons on the home screen.
export const SUPERVISOR_JOBS = [
  { label: "Attendance", icon: ClipboardCheck, to: "/supervisor/attendance", text: "Present, half day or absent" },
  { label: "Material", icon: PackageOpen, to: "/supervisor/material", text: "What came to site, and how much" },
  { label: "My project", icon: Building2, to: "/supervisor/project", text: "Units, 3D view and drawings" }
];

export const SUPERVISOR_MENU = {
  home: "/supervisor",
  profile: "/profile",
  groups: [{ links: [{ label: "Home", icon: House, to: "/supervisor", end: true }, ...SUPERVISOR_JOBS] }],
  tabs: [{ label: "Home", icon: House, to: "/supervisor", end: true, also: ["/profile"] }, ...SUPERVISOR_JOBS]
};

const MENUS = { Builder: BUILDER_MENU, Accountant: ACCOUNTANT_MENU, Supervisor: SUPERVISOR_MENU };

export function menuFor(role) {
  return MENUS[role] || SUPERVISOR_MENU;
}
