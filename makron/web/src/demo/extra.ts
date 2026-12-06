/* Demo data added when the provider, renter and admin workspaces were integrated.
   It merges the reference marketplace (Bengal Precision Works and partners) into MAKRON's own sample data.
   Every company, person, listing, request and proposal here is fictional and illustrative.
   Unlike the original MAKRON sample records, these dates are fixed: they are the dates given in the brief. */
type R = any;

/* Equipment categories used by the marketplace filters and the workspaces. */
export const GROUPS = ["CNC Machines", "Industrial Cutting Machines", "Injection Moulding Machines", "Textile Machinery", "Packaging Machinery", "Metalworking Equipment", "Food Processing Machinery", "Printing Machinery", "Other Industrial Equipment"];
export const AVAILABILITY = ["Available", "Limited Availability", "Currently Unavailable"];

/* Machine photographs bundled with the prototype. Providers can pick one of these when they list a machine. */
export const IMAGES: [string, string][] = [
  ["cnc-milling-machine.jpg", "CNC milling machine (vertical machining centre)"],
  ["cnc-turning-lathe.jpg", "CNC turning lathe"],
  ["hydraulic-press-brake.jpg", "Hydraulic press brake"],
  ["surface-grinder.jpg", "Surface grinding machine"],
  ["injection-moulding-machine.jpg", "Injection moulding machine"],
  ["fabric-cutting-machine.jpg", "Fabric cutting machine"],
  ["laser-cutting-machine.jpg", "Laser cutting machine"],
  ["flow-wrap-packaging-line.jpg", "Flow-wrap packaging line"],
  ["offset-printing-press.jpg", "Offset printing press"],
  ["powder-coating-line.jpg", "Powder coating booth"],
  ["rod-rolling-mill-line.jpg", "Rolling mill"],
  ["cnc-press-brake.jpg", "CNC press brake"],
  ["rotary-tablet-press.jpg", "Rotary tablet press"],
  ["blister-packaging-machine.jpg", "Blister packaging machine"],
  ["optical-grain-sorter.jpg", "Optical grain sorter"],
  ["pouch-packaging-machine.jpg", "Pouch packaging machine"],
  ["paper-slitter-rewinder.jpg", "Paper slitter rewinder"],
  ["paper-guillotine.jpg", "Paper guillotine"],
  ["injection-molding-machine-250t.jpg", "Injection moulding machine (250 T)"],
  ["extrusion-blow-molding-machine.jpg", "Extrusion blow moulding machine"],
  ["self-loading-concrete-mixer.jpg", "Self-loading concrete mixer"],
  ["vibratory-road-roller.jpg", "Vibratory road roller"],
  ["computerized-circular-knitting-machine.jpg", "Circular knitting machine"],
  ["automatic-fabric-cutting-table.jpg", "Automatic fabric cutting table"],
  ["12-head-embroidery-machine.jpg", "Multi-head embroidery machine"],
  ["single-needle-lockstitch-set-10-units.jpg", "Lockstitch sewing machines"],
  ["hydraulic-metal-shearing-machine.jpg", "Hydraulic metal shearing machine"],
  ["tray-dryer.jpg", "Tray dryer"],
];
export const imagePath = (file: string) => "images/equipment/" + file;

/* Equipment category of each existing MAKRON machine type. */
const GROUP_OF: Record<string, string> = {
  Knitting: "Textile Machinery", "Fabric Cutting": "Textile Machinery", Embroidery: "Textile Machinery", "Industrial Sewing": "Textile Machinery", Dyeing: "Textile Machinery", Printing: "Textile Machinery",
  "Rolling Machines": "Metalworking Equipment", "Metal Cutting": "Industrial Cutting Machines", "Metal Processing": "Metalworking Equipment",
  "Tablet Processing": "Other Industrial Equipment", "Capsule Processing": "Other Industrial Equipment", "Liquid Processing": "Other Industrial Equipment", Packaging: "Packaging Machinery",
  "Food Processing": "Food Processing Machinery", Sorting: "Food Processing Machinery", Drying: "Food Processing Machinery",
  "Paper Production": "Other Industrial Equipment", "Paper Cutting": "Printing Machinery", "Paper Rolling": "Printing Machinery", "Offset Printing": "Printing Machinery",
  "Injection Molding": "Injection Moulding Machines", Extrusion: "Other Industrial Equipment", "Blow Molding": "Other Industrial Equipment",
  "CNC Machining": "CNC Machines", "Sheet Metal Forming": "Metalworking Equipment", "Grinding & Finishing": "Metalworking Equipment", "Laser Cutting": "Industrial Cutting Machines", "Surface Finishing": "Metalworking Equipment",
};
export const groupOf = (category: string) => GROUP_OF[category] || "Other Industrial Equipment";

/* Photos for existing MAKRON listings that had none. */
const EXISTING_PHOTOS: Record<string, string> = {
  "Rod Rolling Mill Line": "rod-rolling-mill-line.jpg", "CNC Press Brake": "cnc-press-brake.jpg", "Rotary Tablet Press": "rotary-tablet-press.jpg", "Blister Packaging Machine": "blister-packaging-machine.jpg",
  "Optical Grain Sorter": "optical-grain-sorter.jpg", "Pouch Packaging Machine": "pouch-packaging-machine.jpg", "Paper Slitter Rewinder": "paper-slitter-rewinder.jpg", "Programmable Paper Guillotine": "paper-guillotine.jpg",
  "Injection Molding Machine 250T": "injection-molding-machine-250t.jpg", "Extrusion Blow Molding Machine": "extrusion-blow-molding-machine.jpg", "Self-Loading Concrete Mixer": "self-loading-concrete-mixer.jpg", "Vibratory Road Roller": "vibratory-road-roller.jpg",
};

const NOTE = "Fictional company created for the MAKRON demonstration.";
const STD = { t_operator: "Provider supplies one trained operator", t_transport: "Renter arranges and pays transport for off-site use", t_maintenance: "Provider handles routine maintenance", t_damage: "Renter pays for damage caused by misuse", t_return: "Return in the same condition, allowing normal wear", agreement_duration: "As per each rental request" };
const bdt = (n: number) => Math.round(n * 100);   // money is stored in paisa

const USERS: [number, string, string, string][] = [
  [13, "bengal@makron.demo", "Bengal Manager", "provider"], [14, "padmametal@makron.demo", "Padma Metal Manager", "renter"], [15, "buriganga@makron.demo", "Buriganga Manager", "renter"],
  [16, "delta@makron.demo", "Delta Manager", "provider"], [17, "apex@makron.demo", "Apex Manager", "provider"], [18, "metro@makron.demo", "Metro Manager", "provider"], [19, "coastal@makron.demo", "Coastal Manager", "provider"],
  [20, "barind@makron.demo", "Barind Manager", "provider"], [21, "sylhettea@makron.demo", "Sylhet Tea Manager", "renter"], [22, "jashore@makron.demo", "Jashore Manager", "renter"],
];

/* [id, user, name, industry, subcategory, address, division, district, city, status, founded, category, specializations, description, submitted, reviewed] */
const COMPANIES: R[] = [
  { id: 12, user_id: 13, name: "Bengal Precision Works", industry: "Other", subcategory: "CNC Machining", address: "Plot 21, BSCIC Industrial Estate, Tongi", division: "Dhaka", district: "Gazipur", city: "Tongi, Gazipur", status: "Verified", founded: "2009", business_category: "Precision engineering and CNC machining", specializations: "CNC milling, CNC turning, sheet-metal bending, precision surface grinding", description: "Precision engineering workshop with CNC milling, turning, press-brake and grinding capacity that is idle part of each month. " + NOTE, website: "https://bengal-precision.example", submitted_at: "2026-10-02T10:00:00", reviewed_at: "2026-10-06T15:30:00" },
  { id: 13, user_id: 14, name: "Padma Metal & Engineering SME", industry: "Other", subcategory: "General Machinery", address: "House 8, Road 3, Jinjira, Keraniganj", division: "Dhaka", district: "Dhaka", city: "Keraniganj, Dhaka", status: "Verified", founded: "2016", business_category: "Light engineering and metal fabrication", specializations: "Conveyor parts, brackets, small machine components", description: "Small light-engineering firm that makes conveyor parts and brackets and rents machine time for larger orders. " + NOTE, website: "https://padma-metal.example", submitted_at: "2026-10-12T11:00:00", reviewed_at: "2026-10-15T12:00:00" },
  { id: 14, user_id: 15, name: "Buriganga Switchgear & Fabrication", industry: "Other", subcategory: "General Machinery", address: "Plot 5, Shyampur Industrial Area", division: "Dhaka", district: "Dhaka", city: "Shyampur, Dhaka", status: "Verified", founded: "2012", business_category: "Electrical switchgear and enclosures", specializations: "Distribution boards, junction housings, panel enclosures", description: "Builds low-voltage distribution boards and enclosures for local contractors. " + NOTE, website: "https://buriganga-switchgear.example", submitted_at: "2026-10-20T09:30:00", reviewed_at: "2026-10-23T16:00:00" },
  { id: 15, user_id: 16, name: "Delta Polymer Industries", industry: "Plastics", subcategory: "Injection Molding", address: "Plot 44, BSCIC, Fatullah", division: "Dhaka", district: "Narayanganj", city: "Fatullah, Narayanganj", status: "Verified", founded: "2011", business_category: "Plastic injection moulding", specializations: "HDPE and PP moulded housings, crates and caps", description: "Injection moulding plant with spare press hours between seasonal orders. " + NOTE, website: "https://delta-polymer.example", submitted_at: "2026-09-25T10:00:00", reviewed_at: "2026-09-29T14:00:00" },
  { id: 16, user_id: 17, name: "Apex Textile Solutions", industry: "Garments & Textile", subcategory: "Fabric Cutting", address: "Plot 3, Hemayetpur Road", division: "Dhaka", district: "Dhaka", city: "Savar, Dhaka", status: "Verified", founded: "2014", business_category: "Garment cutting and finishing", specializations: "Automated fabric cutting for woven and knit orders", description: "Cutting room service for garment factories around Savar and Ashulia. " + NOTE, website: "https://apex-textile.example", submitted_at: "2026-09-28T10:00:00", reviewed_at: "2026-10-01T11:00:00" },
  { id: 17, user_id: 18, name: "Metro Metal Works", industry: "Other", subcategory: "Laser Cutting", address: "12 Tejgaon Industrial Area", division: "Dhaka", district: "Dhaka", city: "Tejgaon, Dhaka", status: "Verified", founded: "2007", business_category: "Sheet-metal cutting and finishing", specializations: "Fiber laser cutting, powder coating", description: "Sheet-metal job shop in Tejgaon with laser cutting and powder coating lines. " + NOTE, website: "https://metro-metal.example", submitted_at: "2026-09-30T10:00:00", reviewed_at: "2026-10-03T10:00:00" },
  { id: 18, user_id: 19, name: "Coastal Packaging Ltd", industry: "Food & Agro-processing", subcategory: "Packaging", address: "Road 7, BSCIC Kalurghat", division: "Chattogram", district: "Chattogram", city: "Kalurghat, Chattogram", status: "Verified", founded: "2013", business_category: "Contract food packaging", specializations: "Flow-wrapping, multipacks, retail packs", description: "Contract packer for snack and biscuit brands in Chattogram. " + NOTE, website: "https://coastal-packaging.example", submitted_at: "2026-10-05T10:00:00", reviewed_at: "2026-10-08T13:00:00" },
  { id: 19, user_id: 20, name: "Barind Food Equipment Works", industry: "Food & Agro-processing", subcategory: "Food Processing", address: "BSCIC Industrial Estate, Sapura", division: "Rajshahi", district: "Rajshahi", city: "Sapura, Rajshahi", status: "Pending", founded: "2018", business_category: "Food processing equipment", specializations: "Mango pulping, drying", description: "Applicant: food processing workshop that wants to list a pulping line. " + NOTE, website: "", submitted_at: "2026-12-03T10:20:00", reviewed_at: null },
  { id: 20, user_id: 21, name: "Sylhet Tea Packers", industry: "Food & Agro-processing", subcategory: "Packaging", address: "Khadimnagar Road", division: "Sylhet", district: "Sylhet", city: "Sylhet", status: "Pending", founded: "2020", business_category: "Tea blending and packing", specializations: "Retail tea packs", description: "Applicant: small tea packer that wants to rent packaging capacity in peak season. " + NOTE, website: "", submitted_at: "2026-12-04T15:45:00", reviewed_at: null },
  { id: 21, user_id: 22, name: "Jashore Jute Crafts", industry: "Garments & Textile", subcategory: "Industrial Sewing", address: "Noapara Road", division: "Khulna", district: "Jashore", city: "Jashore", status: "Additional Information Requested", review_note: "Please upload a clearer copy of the trade licence; the licence number is not readable.", founded: "2019", business_category: "Jute bags and crafts", specializations: "Jute shopping bags, home textiles", description: "Applicant: jute products SME that needs cutting and sewing capacity. " + NOTE, website: "", submitted_at: "2026-11-29T12:00:00", reviewed_at: "2026-12-01T10:00:00" },
];

const MACHINES: R[] = [
  { id: 19, company_id: 12, name: "CNC Milling Machine (3-Axis VMC)", industry: "Other", category: "CNC Machining", brand: "Haas", model: "VF-2SS", year: 2019, purchase_date: "2021-03-15", price: bdt(9500000), salvage: bdt(950000), life_years: 12, capacity: 400, capacity_unit: "parts/shift", capacity_text: "762 × 406 × 508 mm travel (X/Y/Z), 12,000 rpm spindle", specs: "3-axis vertical machining centre, 24+1 side-mount tool changer, programmable coolant, probing ready", condition: "Excellent", last_service: "2026-11-20", min_days: 1, max_days: 60, requirements: "Trained CNC operator, 6 bar compressed air, stable three-phase supply", power: "Three-phase 400 V, 25 kVA", operator: "Operator available on request", safety: "Interlocked enclosure doors", inspection: "Spindle and axis check after each rental", function: "Milling, drilling and tapping of metal parts", mode: "onsite", daily: bdt(4500), hourly: bdt(650), monthly: bdt(108000), availability: "Available", fixed_on: 1, partner_on: 1, share_model: "either", share_pct: 25, util: 80, image: "cnc-milling-machine.jpg", created: "2026-10-08 10:00:00" },
  { id: 20, company_id: 12, name: "CNC Turning Lathe Center", industry: "Other", category: "CNC Machining", brand: "Mazak", model: "Quick Turn Smart 200M", year: 2018, purchase_date: "2020-08-10", price: bdt(8200000), salvage: bdt(820000), life_years: 12, capacity: 350, capacity_unit: "parts/shift", capacity_text: "Ø 300 mm maximum turning diameter, 500 mm turning length, live tooling", specs: "2-axis CNC lathe with milling capability (M), 12-station turret, bar feeder ready", condition: "Good", last_service: "2026-11-05", min_days: 1, max_days: 60, requirements: "Trained CNC operator, bar stock prepared by renter", power: "Three-phase 400 V, 20 kVA", operator: "Operator available on request", safety: "Full enclosure with door interlock", inspection: "Chuck and turret alignment check", function: "Turning, facing, threading and light milling", mode: "onsite", daily: bdt(4200), hourly: bdt(600), monthly: bdt(100000), availability: "Available", fixed_on: 1, partner_on: 1, share_model: "either", share_pct: 25, util: 45, image: "cnc-turning-lathe.jpg", created: "2026-10-08 10:20:00" },
  { id: 21, company_id: 12, name: "Hydraulic CNC Press Brake (160-Ton)", industry: "Other", category: "Sheet Metal Forming", brand: "Amada", model: "HFE M2 1603", year: 2017, purchase_date: "2019-05-20", price: bdt(11000000), salvage: bdt(1100000), life_years: 15, capacity: 600, capacity_unit: "bends/shift", capacity_text: "160-ton bending force, 3,000 mm bending length", specs: "Hydraulic CNC press brake with back gauge, sectional tooling, angle programming", condition: "Good", last_service: "2026-10-28", min_days: 2, max_days: 45, requirements: "Operator with press-brake training; tooling selection agreed in advance", power: "Three-phase 400 V, 15 kVA", operator: "Operator included", safety: "Light curtain guarding", inspection: "Hydraulic and tooling inspection", function: "Bending sheet metal for enclosures and brackets", mode: "onsite", daily: bdt(5500), hourly: bdt(800), monthly: bdt(132000), availability: "Limited Availability", fixed_on: 1, partner_on: 1, share_model: "profit", share_pct: 30, util: 30, image: "hydraulic-press-brake.jpg", created: "2026-10-09 09:00:00" },
  { id: 22, company_id: 12, name: "Precision Surface Grinding Machine", industry: "Other", category: "Grinding & Finishing", brand: "Okamoto", model: "ACC-1224DX Automatic Grinder", year: 2016, purchase_date: "2018-11-12", price: bdt(5200000), salvage: bdt(520000), life_years: 15, capacity: 120, capacity_unit: "plates/shift", capacity_text: "300 × 600 mm table, ±0.002 mm flatness", specs: "Automatic surface grinder with magnetic chuck and automatic down-feed", condition: "Good", last_service: "2026-11-25", min_days: 1, max_days: 60, requirements: "Experienced grinding operator; coolant supplied by provider", power: "Three-phase 400 V, 10 kVA", operator: "Operator available on request", safety: "Wheel guard and emergency stop", inspection: "Wheel balancing and chuck flatness check", function: "Precision flat grinding of tool steel and dies", mode: "onsite", daily: bdt(2800), hourly: bdt(400), monthly: bdt(67000), availability: "Available", fixed_on: 1, partner_on: 1, share_model: "either", share_pct: 20, util: 65, image: "surface-grinder.jpg", created: "2026-12-02 11:00:00" },
  { id: 23, company_id: 15, name: "Industrial Injection Moulding Machine (250-Ton)", industry: "Plastics", category: "Injection Molding", brand: "Chen Hsong", model: "Jetmaster JM250", year: 2019, purchase_date: "2020-02-01", price: bdt(14500000), salvage: bdt(1450000), life_years: 12, capacity: 6000, capacity_unit: "parts/day", capacity_text: "250-ton clamping force, 1,100 g shot weight", specs: "Servo-hydraulic injection moulding machine with hot-runner controller and robot sprue picker", condition: "Excellent", last_service: "2026-11-18", min_days: 3, max_days: 90, requirements: "Renter supplies the mould; provider sets up and runs trials", power: "Three-phase 400 V, 45 kVA", operator: "Setter and operator included", safety: "Guarded clamp area", inspection: "Mould fit and trial shots before production", function: "Moulding HDPE and PP housings, crates and caps", mode: "onsite", daily: bdt(8000), hourly: bdt(1150), monthly: bdt(190000), availability: "Available", fixed_on: 1, partner_on: 1, share_model: "either", share_pct: 22, image: "injection-moulding-machine.jpg", created: "2026-10-01 12:00:00" },
  { id: 24, company_id: 16, name: "Industrial Fabric Cutting Machine", industry: "Garments & Textile", category: "Fabric Cutting", brand: "Lectra", model: "VectorFashion iX6", year: 2018, purchase_date: "2019-07-01", price: bdt(7800000), salvage: bdt(780000), life_years: 10, capacity: 2500, capacity_unit: "garment sets/day", capacity_text: "High-volume production: up to 7 cm compressed lay, 1.8 m cutting width", specs: "Automatic conveyor cutter with vacuum hold-down and marker import", condition: "Good", last_service: "2026-11-10", min_days: 1, max_days: 45, requirements: "Markers in DXF or plotter format; renter supplies fabric", power: "Three-phase 400 V, 20 kVA", operator: "Cutting operator included", safety: "Blade guard and emergency stops", inspection: "Blade and vacuum check", function: "Cutting woven and knit fabric lays", mode: "onsite", daily: bdt(3000), hourly: bdt(450), monthly: bdt(72000), availability: "Available", fixed_on: 1, partner_on: 1, share_model: "revenue", share_pct: 15, image: "fabric-cutting-machine.jpg", created: "2026-10-02 12:00:00" },
  { id: 25, company_id: 17, name: "CNC Fiber Laser Cutting Machine", industry: "Other", category: "Laser Cutting", brand: "Trumpf", model: "TruLaser 3030 fiber", year: 2020, purchase_date: "2021-01-15", price: bdt(22000000), salvage: bdt(2200000), life_years: 12, capacity: 180, capacity_unit: "sheets/shift", capacity_text: "3 kW fiber source, 3,000 × 1,500 mm sheet, up to 20 mm mild steel", specs: "Fiber laser with automatic nozzle changer and pallet changer", condition: "Excellent", last_service: "2026-11-22", min_days: 1, max_days: 30, requirements: "Cutting files in DXF; renter supplies sheet metal", power: "Three-phase 400 V, 40 kVA", operator: "Programmer and operator included", safety: "Class 1 laser enclosure", inspection: "Optics cleaning after each rental", function: "Cutting mild steel, stainless steel and aluminium sheets", mode: "onsite", daily: bdt(6500), hourly: bdt(950), monthly: bdt(156000), availability: "Available", fixed_on: 1, partner_on: 0, share_model: "", share_pct: null, image: "laser-cutting-machine.jpg", created: "2026-10-04 12:00:00" },
  { id: 26, company_id: 18, name: "Industrial Packaging & Flow-Wrap Line", industry: "Food & Agro-processing", category: "Packaging", brand: "Ilapak", model: "Delta 3000 LDR", year: 2019, purchase_date: "2020-06-01", price: bdt(9800000), salvage: bdt(980000), life_years: 10, capacity: 50000, capacity_unit: "packs/day", capacity_text: "Up to 120 packs per minute, horizontal flow wrapping", specs: "Flow wrapper with infeed conveyor, date coder and metal detector", condition: "Excellent", last_service: "2026-11-15", min_days: 2, max_days: 60, requirements: "Food-grade film supplied by renter; hygiene rules of the plant apply", power: "Three-phase 400 V, 12 kVA", operator: "Line operator included", safety: "Guarded jaws and emergency stops", inspection: "Seal and metal detector test before each run", function: "Flow-wrapping biscuits, snacks and bars", mode: "onsite", daily: bdt(5000), hourly: bdt(720), monthly: bdt(120000), availability: "Available", fixed_on: 1, partner_on: 1, share_model: "either", share_pct: 25, image: "flow-wrap-packaging-line.jpg", created: "2026-10-06 12:00:00" },
  { id: 27, company_id: 5, name: "Offset Printing Press (4-Colour)", industry: "Pulp & Paper", category: "Offset Printing", brand: "Heidelberg", model: "Speedmaster SM 74-4", year: 2012, purchase_date: "2016-04-01", price: bdt(16000000), salvage: bdt(1600000), life_years: 15, capacity: 12000, capacity_unit: "sheets/hour", capacity_text: "520 × 740 mm sheet, 4 colours", specs: "Four-colour sheet-fed offset press with CPC ink control", condition: "Good", last_service: "2026-11-01", min_days: 1, max_days: 30, requirements: "Plates and paper supplied by renter", power: "Three-phase 400 V, 35 kVA", operator: "Press operator included", safety: "Guarded cylinders", inspection: "Colour calibration before each job", function: "Printing cartons, labels and leaflets", mode: "onsite", daily: bdt(7500), hourly: bdt(1100), monthly: bdt(180000), availability: "Available", fixed_on: 1, partner_on: 1, share_model: "revenue", share_pct: 20, image: "offset-printing-press.jpg", created: "2026-11-12 12:00:00" },
  { id: 28, company_id: 17, name: "Powder Coating Booth & Curing Oven", industry: "Other", category: "Surface Finishing", brand: "Gema", model: "OptiCenter OC07 with batch oven", year: 2019, purchase_date: "2020-09-01", price: bdt(4200000), salvage: bdt(420000), life_years: 10, capacity: 300, capacity_unit: "m²/shift", capacity_text: "Batch oven 2.4 × 1.5 × 2 m, up to 200 °C", specs: "Manual powder coating booth with cartridge recovery and gas-fired batch curing oven", condition: "Good", last_service: "2026-11-08", min_days: 1, max_days: 30, requirements: "Parts pre-treated; powder supplied by renter", power: "Three-phase 400 V, 18 kVA", operator: "Coater included", safety: "Extraction and fire suppression", inspection: "Booth filter and oven temperature check", function: "Powder coating metal parts and enclosures", mode: "onsite", daily: bdt(3500), hourly: bdt(500), monthly: bdt(84000), availability: "Available", fixed_on: 1, partner_on: 1, share_model: "either", share_pct: 20, image: "powder-coating-line.jpg", created: "2026-11-20 12:00:00" },
];

/* Rental requests from the brief. Ids follow the REQ-2026-### numbers. */
const REQUESTS: R[] = [
  { id: 101, machine_id: 25, renter_id: 14, provider_id: 18, start: "2026-12-10", end: "2026-12-13", status: "Approved", total: bdt(26000), units: 4, usage: "Laser cutting of 3 mm mild-steel brackets and gussets for a conveyor order", location: "Metro Metal Works, Tejgaon, Dhaka", created: "2026-12-01 10:15:00",
    events: [["Pending", "Request sent", 14, "2026-12-01 10:15:00"], ["Under Review", "", 18, "2026-12-02 09:40:00"], ["Approved", "Approved by provider", 18, "2026-12-03 11:05:00"]], agreement: true },
  { id: 102, machine_id: 20, renter_id: 14, provider_id: 13, start: "2026-12-15", end: "2026-12-19", status: "Pending", total: bdt(21000), units: 5, usage: "Turning 1,200 stainless-steel shafts for a pump assembly order", location: "Bengal Precision Works, Tongi, Gazipur", created: "2026-12-04 09:30:00",
    events: [["Pending", "Request sent", 14, "2026-12-04 09:30:00"]] },
  { id: 103, machine_id: 21, renter_id: 15, provider_id: 13, start: "2026-12-12", end: "2026-12-14", status: "Under Review", total: bdt(16500), units: 3, usage: "Bending 1.5 mm steel panels for distribution board enclosures", location: "Bengal Precision Works, Tongi, Gazipur", created: "2026-12-03 14:00:00",
    events: [["Pending", "Request sent", 15, "2026-12-03 14:00:00"], ["Under Review", "", 13, "2026-12-04 10:10:00"]] },
  { id: 104, machine_id: 19, renter_id: 14, provider_id: 13, start: "2026-11-24", end: "2026-11-27", status: "Completed", total: bdt(18000), units: 4, usage: "Milling aluminium motor mounts for a pilot batch", location: "Bengal Precision Works, Tongi, Gazipur", created: "2026-11-18 16:20:00",
    events: [["Pending", "Request sent", 14, "2026-11-18 16:20:00"], ["Approved", "Approved by provider", 13, "2026-11-19 10:00:00"], ["Payment Pending", "Both parties accepted", 14, "2026-11-19 15:00:00"], ["Confirmed", "Demo payment recorded", 14, "2026-11-20 10:30:00"], ["Active", "Machine handed over", 13, "2026-11-24 08:30:00"], ["Completed", "Work finished", 13, "2026-11-27 18:00:00"]],
    agreement: "both", payments: [["advance", 0.4, "2026-11-20T10:30:00"], ["remaining", 0.6, "2026-11-28T11:00:00"]] },
];

/* Production partnership proposals from the brief, plus two more so each demo account has a full history. */
const PROPOSALS: R[] = [
  { id: 201, machine_id: 19, renter_id: 14, provider_id: 13, project: "Precision Aluminium Conveyor Brackets", product: "Machined 6061 aluminium conveyor mounting brackets", description: "Milling, drilling and tapping 2,000 brackets for a food-processing conveyor builder. Padma Metal supplies aluminium bar stock, an operator assistant and quality checks; the milling machine and its operator come from Bengal Precision Works.", quantity: 2000, unit: "pieces", duration: "5 weeks", start: "2027-01-04", end: "2027-02-05", revenue: bdt(480000), raw: bdt(180000), labour: bdt(70000), power: bdt(25000), other: bdt(15000), model: "profit", pct: 25, status: "Negotiation", note: "Tooling wear on 6061 is higher than estimated. Can the owner share rise to 28%, or can we agree a minimum of ৳50,000?", at: "2026-11-28 11:00:00",
    events: [["Pending Review", "Proposal submitted", 14, "2026-11-28 11:00:00"], ["Under Review", "", 13, "2026-11-30 10:00:00"], ["Negotiation", "Tooling wear on 6061 is higher than estimated. Can the owner share rise to 28%, or can we agree a minimum of ৳50,000?", 13, "2026-12-02 16:30:00"]] },
  { id: 202, machine_id: 23, renter_id: 15, provider_id: 16, project: "Heavy-Duty HDPE Electrical Junction Housings", product: "HDPE junction housings with snap-fit lids", description: "Moulding 8,000 weather-proof junction housings for Buriganga's distribution-board range, using Buriganga's own two-cavity mould.", quantity: 8000, unit: "units", duration: "4 weeks", start: "2026-11-30", end: "2026-12-24", revenue: bdt(360000), raw: bdt(135000), labour: bdt(45000), power: bdt(20000), other: bdt(10000), model: "revenue", pct: 22, status: "Approved", at: "2026-11-20 09:00:00", request_id: 105,
    events: [["Pending Review", "Proposal submitted", 15, "2026-11-20 09:00:00"], ["Under Review", "", 16, "2026-11-21 10:00:00"], ["Approved", "Accepted by the equipment owner", 16, "2026-11-24 12:00:00"]] },
  { id: 203, machine_id: 26, renter_id: 10, provider_id: 19, project: "Retail Flow-Wrapped Dry Biscuit & Nut Packs", product: "Flow-wrapped 60 g biscuit and nut snack packs", description: "Wrapping 40,000 retail packs for a regional launch. Teesta Foods supplies the biscuits, nuts and printed film; Coastal Packaging runs the line.", quantity: 40000, unit: "packs", duration: "3 weeks", start: "2027-01-10", end: "2027-01-31", revenue: bdt(250000), raw: bdt(110000), labour: bdt(35000), power: bdt(15000), other: bdt(10000), model: "profit", pct: 25, status: "Pending Review", at: "2026-12-05 10:30:00",
    events: [["Pending Review", "Proposal submitted", 10, "2026-12-05 10:30:00"]] },
  { id: 204, machine_id: 22, renter_id: 14, provider_id: 13, project: "Ground Tool-Steel Die Plates", product: "Surface-ground D2 tool-steel die plates", description: "Precision grinding of 600 die plates for a local press-tool maker.", quantity: 600, unit: "plates", duration: "3 weeks", start: "2026-12-21", end: "2027-01-15", revenue: bdt(240000), raw: bdt(95000), labour: bdt(30000), power: bdt(15000), other: bdt(10000), model: "revenue", pct: 18, status: "Approved", at: "2026-11-25 14:00:00", request_id: 106,
    events: [["Pending Review", "Proposal submitted", 14, "2026-11-25 14:00:00"], ["Approved", "Accepted by the equipment owner", 13, "2026-12-01 09:30:00"]] },
  { id: 205, machine_id: 21, renter_id: 15, provider_id: 13, project: "Folded Steel Distribution Board Enclosures", product: "Folded 1.2 mm steel enclosures for distribution boards", description: "Bending and folding 1,200 enclosures; Buriganga supplies cut blanks and finishes the assembly in its own plant.", quantity: 1200, unit: "units", duration: "5 weeks", start: "2027-01-11", end: "2027-02-12", revenue: bdt(540000), raw: bdt(260000), labour: bdt(60000), power: bdt(20000), other: bdt(20000), model: "profit", pct: 30, status: "Pending Review", at: "2026-12-05 15:10:00",
    events: [["Pending Review", "Proposal submitted", 15, "2026-12-05 15:10:00"]] },
];

/* Adds the integrated demo data to a fresh copy of MAKRON's sample tables. */
export function extend(t: R, ctx: { agreement: (r: R) => void; signAgreement: (r: R, at: string) => void }) {
  const name = (uid: number) => t.users.find((u: R) => u.id === uid).name;
  const doc = t.files.find((f: R) => f.kind === "doc");
  // New machine types under the existing industries
  [["Other", "CNC Machining"], ["Other", "Sheet Metal Forming"], ["Other", "Grinding & Finishing"], ["Other", "Laser Cutting"], ["Other", "Surface Finishing"], ["Pulp & Paper", "Offset Printing"]]
    .forEach(([industry, n]) => t.categories.push({ id: Math.max(...t.categories.map((c: R) => c.id)) + 1, industry, name: n }));
  // Existing MAKRON listings keep everything and gain the new fields
  for (const m of t.machines) {
    Object.assign(m, { group: groupOf(m.category), availability: m.name === "Rod Rolling Mill Line" ? "Limited Availability" : "Available", fixed_on: m.rent_type === "fixed" ? 1 : 0,
      partner_on: m.rent_type === "profit" || ["Injection Molding Machine 250T", "12-Head Embroidery Machine"].includes(m.name) ? 1 : 0, share_model: m.rent_type === "profit" ? "profit" : "either", share_pct: m.share_pct ?? 20,
      capacity_text: "", specs: "", location: "", util: null, removed: 0 });
    if (!m.image && EXISTING_PHOTOS[m.name]) m.image = imagePath(EXISTING_PHOTOS[m.name]);
  }
  for (const c of t.companies) Object.assign(c, { founded: c.founded || "", website: "", business_category: c.industry, specializations: c.subcategory || "" });
  // Accounts
  for (const [id, email, n, role] of USERS) t.users.push({ id, email, phone: "01700-000000", name: n, password: null, role, contact_verified: 1, suspended: 0, code: null, reset_token: null, reset_expires: null, created: "2026-10-01 09:00:00" });
  for (const c of COMPANIES) {
    const u = t.users.find((x: R) => x.id === c.user_id);
    t.companies.push({ ...c, contact: u.name, phone: "01700-000000", email: u.email, reg_no: "SAMPLE-REG-" + String(c.user_id).padStart(4, "0"), license_no: "SAMPLE-TL-" + String(c.user_id).padStart(4, "0"), logo_id: null, requirements: "{}", sample: 1, caab_applicable: "no", caab_no: "", review_note: c.review_note || "" });
    const fid = Math.max(...t.files.map((f: R) => f.id)) + 1;
    t.files.push({ ...doc, id: fid, owner: c.user_id, original: "sample-registration.pdf", doc_type: "Company registration certificate", review: c.status === "Verified" ? "Accepted" : "Pending", note: "", at: c.submitted_at });
    if (c.status === "Additional Information Requested") t.files.push({ ...doc, id: fid + 1, owner: c.user_id, original: "trade-licence-scan.pdf", doc_type: "Trade licence", review: "Rejected", note: "Licence number is not readable", at: c.submitted_at });
    const ev = (status: string, note: string, at: string, actor = "Platform Admin") => t.verification_events.push({ id: t.verification_events.length + 1, company_id: c.id, status, note, actor, checks: "", at });
    ev("Pending", "Submitted for verification", c.submitted_at, u.name);
    if (c.status === "Verified") { ev("Under Review", "", c.submitted_at.slice(0, 10) + " 16:00:00"); ev("Verified", "Sample record", c.reviewed_at); }
    if (c.status === "Additional Information Requested") ev(c.status, c.review_note, c.reviewed_at);
  }
  for (const m of MACHINES) t.machines.push({ ...STD, rent_type: m.fixed_on ? "fixed" : "profit", profit_method: null, payment_date: null, profit_advance: 0, reporting: null, photos: "[]", status: "approved", active: 1, removed: 0, location: "", description: m.specs + ". " + m.function + ".", ...m, image: imagePath(m.image), group: groupOf(m.category) });
  // Requests, their timelines, agreements and payments
  let eid = Math.max(...t.events.map((e: R) => e.id));
  const addEvents = (rid: number, list: R[]) => list.forEach(([status, note, uid, at]) => t.events.push({ id: ++eid, request_id: rid, status, note, actor: name(uid), at }));
  for (const x of REQUESTS) {
    const { events, agreement, payments, ...r } = x;
    const req = { mode: "onsite", rent_type: "fixed", unit: "daily", advance: 0, notes: "", proposal: null, profit: null, business: "", contact: "", phone: "", ...r };
    const c = t.companies.find((y: R) => y.user_id === r.renter_id); Object.assign(req, { business: c.name, contact: c.contact, phone: c.phone });
    t.requests.push(req); addEvents(r.id, events);
    if (agreement) { ctx.agreement(req); if (agreement === "both") ctx.signAgreement(req, events[2][3]); }
    let pid = Math.max(0, ...t.payments.map((p: R) => p.id));
    (payments || []).forEach(([kind, share, at]: R) => t.payments.push({ id: ++pid, request_id: r.id, kind, amount: Math.round(r.total * share), due: kind === "advance" ? "before_start" : "after_completion", status: "Paid", ref: "DEMO-" + (r.id * 7919 + pid).toString(16).toUpperCase().padStart(10, "0"), method: "Demo bKash", paid_at: at }));
  }
  // Proposals and the partnership agreements created when they were approved
  t.proposals = []; t.proposal_events = [];
  let pe = 0;
  for (const x of PROPOSALS) {
    const { events, ...p } = x;
    const c = t.companies.find((y: R) => y.user_id === p.renter_id);
    t.proposals.push({ note: "", request_id: null, updated: events[events.length - 1][3], business: JSON.stringify({ name: c.name, contact: c.contact, phone: c.phone, location: c.city || c.district }), ...p });
    events.forEach(([status, note, uid, at]: R) => t.proposal_events.push({ id: ++pe, proposal_id: p.id, status, note, actor: name(uid), at }));
    if (p.request_id) {
      const r = { id: p.request_id, machine_id: p.machine_id, renter_id: p.renter_id, provider_id: p.provider_id, start: p.start, end: p.end, mode: "onsite", rent_type: "profit", unit: "profit", units: 0, total: 0, advance: 0, usage: p.product, location: "At the equipment owner's factory", notes: "", status: "Approved", proposal: null, profit: null, proposal_id: p.id, share_pct: p.pct, share_model: p.model, business: c.name, contact: c.contact, phone: c.phone, created: events[events.length - 1][3] };
      r.units = Math.round((Date.parse(r.end) - Date.parse(r.start)) / 864e5) + 1;
      t.requests.push(r); ctx.agreement(r); addEvents(r.id, [["Approved", "Partnership proposal PRP-2026-" + p.id + " accepted", p.provider_id, events[events.length - 1][3]]]);
      if (p.id === 202) { ctx.signAgreement(r, "2026-11-26 10:00:00"); r.status = "Active"; addEvents(r.id, [["Confirmed", "Both parties accepted. No advance agreed", p.renter_id, "2026-11-26 10:00:00"], ["Active", "Machine handed over", p.provider_id, "2026-11-30 08:00:00"]]); }
    }
  }
  // Notifications so the demo inboxes are not empty
  let nid = Math.max(...t.notifications.map((n: R) => n.id));
  const note = (user_id: number, text: string, link: string, at: string, read = 0) => t.notifications.push({ id: ++nid, user_id, text, link, read, at });
  note(13, "New rental request received", "/requests/102", "2026-12-04 09:30:00"); note(13, "New rental request received", "/requests/103", "2026-12-03 14:00:00", 1);
  note(13, "New partnership proposal received", "/proposals/205", "2026-12-05 15:10:00"); note(14, "Request approved. Please review and accept the agreement", "/requests/101", "2026-12-03 11:05:00");
  note(14, "The equipment owner asked to negotiate your proposal", "/proposals/201", "2026-12-02 16:30:00"); note(19, "New partnership proposal received", "/proposals/203", "2026-12-05 10:30:00");
  note(1, "A company is waiting for verification", "/admin/providers", "2026-12-03 10:20:00"); note(1, "A company is waiting for verification", "/admin/renters", "2026-12-04 15:45:00");
}
