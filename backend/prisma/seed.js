import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { pathToFileURL } from 'url';

const prisma = new PrismaClient();

export async function seedDatabase() {
  const passwordHash = await bcrypt.hash('Password123!', 12);

  // 1. Seed Users across Customer & Admin/Staff Roles
  const userSpecs = [
    { name: 'Vikramaditya Rao', email: 'admin@example.com', role: 'SUPER_ADMIN', phone: '+91 98450 11223', city: 'Bengaluru', company: 'INTERIO360 Studio' },
    { name: 'Priya Sharma', email: 'customer@example.com', role: 'CUSTOMER', phone: '+91 98801 44556', city: 'Bengaluru', company: 'Homeowner' },
    { name: 'Rahul Mehta', email: 'rahul.customer@example.com', role: 'CUSTOMER', phone: '+91 99002 77889', city: 'Bengaluru', company: 'Homeowner' },
    { name: 'Ananya Roy', email: 'designer@example.com', role: 'DESIGNER', phone: '+91 98451 33445', city: 'Bengaluru', company: 'INTERIO360 Studio' },
    { name: 'Karthik Nair', email: 'pm@example.com', role: 'PROJECT_MANAGER', phone: '+91 98452 55667', city: 'Bengaluru', company: 'INTERIO360 Studio' },
    { name: 'Meera Iyer', email: 'estimator@example.com', role: 'ESTIMATOR', phone: '+91 98453 66778', city: 'Bengaluru', company: 'INTERIO360 Studio' },
    { name: 'Suresh Menon', email: 'finance@example.com', role: 'FINANCE', phone: '+91 98454 88990', city: 'Bengaluru', company: 'INTERIO360 Studio' },
    { name: 'Rajesh Buildcraft', email: 'contractor@example.com', role: 'CONTRACTOR', phone: '+91 97400 11220', city: 'Bengaluru', company: 'Buildcraft Civil Works' },
    { name: 'Apex Interiors Supply', email: 'vendor@example.com', role: 'VENDOR', phone: '+91 97401 33440', city: 'Bengaluru', company: 'Apex Timber & Hardware' }
  ];

  const usersByEmail = {};
  for (const u of userSpecs) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: { name: u.name, role: u.role, phone: u.phone, city: u.city, company: u.company },
      create: { ...u, passwordHash }
    });
    usersByEmail[u.email] = user;
  }

  const priya = usersByEmail['customer@example.com'];
  const rahul = usersByEmail['rahul.customer@example.com'];
  const designer = usersByEmail['designer@example.com'];
  const pm = usersByEmail['pm@example.com'];
  const admin = usersByEmail['admin@example.com'];

  // 2. System Settings (Configurable Estimation & Company Profile)
  await prisma.systemSetting.upsert({
    where: { key: 'estimation_config' },
    update: {},
    create: {
      key: 'estimation_config',
      value: {
        companyName: 'INTERIO360 Design & Turnkey Pvt. Ltd.',
        gstin: '29AAACI3601F1Z5',
        address: 'Level 4, 100 Feet Road, Indiranagar, Bengaluru 560038',
        phone: '+91 80 4123 8900',
        email: 'concierge@interio360.in',
        defaultGstPct: 18,
        defaultWastagePct: 5,
        designFeePct: 6,
        pmFeePct: 5,
        transportRatePerSqft: 12,
        packages: {
          Economy: { multiplier: 0.82, label: 'Essential Matte & Commercial Ply' },
          Standard: { multiplier: 1.0, label: 'Signature BWP & High-Pressure Laminate' },
          Premium: { multiplier: 1.32, label: 'Bespoke Veneer, Quartz & Profile Lighting' },
          Luxury: { multiplier: 1.68, label: 'Italian Marble, PU Lacquer & Automation' }
        }
      }
    }
  });

  // 3. Vendors
  const vendorSpecs = [
    { name: 'Apex Timber & Plywood Mart', category: 'Carpentry', contactPerson: 'Arvind Jain', email: 'sales@apextimber.in', phone: '+91 98455 10010', city: 'Bengaluru', gstin: '29AABCA1234D1Z1', rating: 4.8 },
    { name: 'Hettich & Hafele Studio Hub', category: 'Hardware', contactPerson: 'Nikhil Rao', email: 'orders@hettichhub.in', phone: '+91 98455 20020', city: 'Bengaluru', gstin: '29AABCH5678E1Z2', rating: 4.9 },
    { name: 'Lumina Architectural Lighting', category: 'Lighting', contactPerson: 'Divya Kapoor', email: 'projects@luminalight.in', phone: '+91 98455 30030', city: 'Mumbai', gstin: '27AABCL9012F1Z3', rating: 4.7 },
    { name: 'Deccan Marble & Stone Works', category: 'Flooring', contactPerson: 'Imran Pasha', email: 'dispatch@deccanstone.in', phone: '+91 98455 40040', city: 'Bengaluru', gstin: '29AABCD3456G1Z4', rating: 4.6 }
  ];

  const vendors = [];
  for (const v of vendorSpecs) {
    const existing = await prisma.vendor.findFirst({ where: { name: v.name } });
    vendors.push(existing || (await prisma.vendor.create({ data: v })));
  }

  // 4. Comprehensive Material & Furniture Catalogue
  const materialSpecs = [
    { sku: 'PLY-BWP-710', name: 'CenturyPly Club Prime BWP 710 (18mm)', category: 'Plywood', brand: 'CenturyPly', spec: 'IS:710 Marine Boiling Water Proof', dimensions: '8ft x 4ft x 18mm', unit: 'sheet', costPrice: 2150, unitPrice: 2550, gstPct: 18, stockQty: 140, minStock: 30, swatchColor: '#C59B6D', supplierId: vendors[0].id },
    { sku: 'HDH-TESA-18', name: 'Action TESA HDHMR Moisture Guard Board', category: 'HDHMR', brand: 'Action TESA', spec: 'High Density 850+ kg/m3', dimensions: '8ft x 4ft x 18mm', unit: 'sheet', costPrice: 1750, unitPrice: 2050, gstPct: 18, stockQty: 95, minStock: 25, swatchColor: '#8B9A82', supplierId: vendors[0].id },
    { sku: 'LAM-MER-01', name: 'Merino Anti-Fingerprint Matte Laminate', category: 'Laminates', brand: 'Merino', spec: '1.0mm Warm Ivory Silk Finish', dimensions: '8ft x 4ft x 1mm', unit: 'sheet', costPrice: 1150, unitPrice: 1450, gstPct: 18, stockQty: 180, minStock: 40, swatchColor: '#EAE4D7', supplierId: vendors[0].id },
    { sku: 'VEN-TEAK-02', name: 'Decowood Fluted Natural Burma Teak Veneer', category: 'Veneers', brand: 'Greenlam', spec: '0.5mm Quarter-Cut Architectural Veneer', dimensions: '8ft x 4ft', unit: 'sheet', costPrice: 2400, unitPrice: 2950, gstPct: 18, stockQty: 42, minStock: 15, swatchColor: '#9C734B', supplierId: vendors[0].id },
    { sku: 'ACR-GLS-03', name: 'Rehau High-Gloss Acrylic Kitchen Shutter Sheet', category: 'Acrylic', brand: 'Rehau', spec: '1.5mm Scratch Resistant Polymer', dimensions: '8ft x 4ft', unit: 'sheet', costPrice: 3100, unitPrice: 3750, gstPct: 18, stockQty: 16, minStock: 20, swatchColor: '#D8D3C8', supplierId: vendors[0].id },
    { sku: 'FLR-BOT-01', name: 'Italian Botticino Classico Marble Slab', category: 'Marble', brand: 'Deccan Import', spec: '18mm Honed & Pre-Polished', dimensions: 'Slab Sqft', unit: 'sqft', costPrice: 360, unitPrice: 440, gstPct: 18, stockQty: 950, minStock: 200, swatchColor: '#E5DEC9', supplierId: vendors[3].id },
    { sku: 'FLR-KAJ-02', name: 'Kajaria Eternity 800x1600 Porcelain Tile', category: 'Tiles', brand: 'Kajaria', spec: 'Matte Limestone Look Vitrified', dimensions: '800 x 1600 mm', unit: 'sqft', costPrice: 78, unitPrice: 105, gstPct: 18, stockQty: 1400, minStock: 300, swatchColor: '#CBC4B6', supplierId: vendors[3].id },
    { sku: 'PNT-ROY-01', name: 'Asian Paints Royale Aspira Luxury Emulsion', category: 'Paint', brand: 'Asian Paints', spec: 'Zero VOC Washable Silk Sheen', dimensions: 'Coverage per sqft', unit: 'sqft', costPrice: 26, unitPrice: 36, gstPct: 18, stockQty: 3200, minStock: 500, swatchColor: '#F7F5F0', supplierId: vendors[0].id },
    { sku: 'CLG-GYP-01', name: 'Saint-Gobain Gyproc 12.5mm False Ceiling', category: 'False ceiling', brand: 'Saint-Gobain', spec: 'GI Channel Frame + Moisture Board', dimensions: 'Sqft Installed', unit: 'sqft', costPrice: 88, unitPrice: 118, gstPct: 18, stockQty: 1800, minStock: 400, swatchColor: '#F1F0EC', supplierId: vendors[0].id },
    { sku: 'HDW-HET-01', name: 'Hettich Sensys 110° Soft-Close Concealed Hinge', category: 'Hinges', brand: 'Hettich', spec: 'Integrated Silent System', dimensions: 'Pair', unit: 'pair', costPrice: 390, unitPrice: 495, gstPct: 18, stockQty: 310, minStock: 60, swatchColor: '#6D6D68', supplierId: vendors[1].id },
    { sku: 'HDW-HAF-02', name: 'Hafele Matrix Box P Soft-Close Drawer Set', category: 'Channels', brand: 'Hafele', spec: '40kg Load Capacity Anthracite', dimensions: '500mm Depth', unit: 'set', costPrice: 2450, unitPrice: 3100, gstPct: 18, stockQty: 75, minStock: 20, swatchColor: '#3A3A36', supplierId: vendors[1].id },
    { sku: 'HDW-BRS-03', name: 'Brushed Bronze Knurled Cabinet Profile Pull', category: 'Handles', brand: 'Studio Brass', spec: 'Solid Anodized Aluminium / Bronze', dimensions: '200mm CC', unit: 'piece', costPrice: 420, unitPrice: 580, gstPct: 18, stockQty: 220, minStock: 40, swatchColor: '#A88A63', supplierId: vendors[1].id },
    { sku: 'LGT-PHL-01', name: 'Philips 12W Architectural Deep Recessed COB', category: 'Lighting', brand: 'Philips', spec: '3000K Warm White CRI>90 Anti-Glare', dimensions: '90mm Cutout', unit: 'unit', costPrice: 640, unitPrice: 850, gstPct: 18, stockQty: 180, minStock: 30, swatchColor: '#F3D299', supplierId: vendors[2].id },
    { sku: 'LGT-PRF-02', name: 'Recessed 24V Linear LED Cove Profile Strip', category: 'Lighting', brand: 'Lumina', spec: 'IP20 14W/m + Aluminium Diffuser', dimensions: 'Running Meter', unit: 'meter', costPrice: 310, unitPrice: 420, gstPct: 18, stockQty: 420, minStock: 80, swatchColor: '#E8C58E', supplierId: vendors[2].id },
    { sku: 'ELE-LEG-01', name: 'Legrand Arteor Charcoal Modular Switch Point', category: 'Electrical accessories', brand: 'Legrand', spec: 'Concealed Copper + Plate', dimensions: 'Per Point', unit: 'point', costPrice: 580, unitPrice: 780, gstPct: 18, stockQty: 260, minStock: 50, swatchColor: '#252522', supplierId: vendors[2].id },
    { sku: 'KIT-QTZ-01', name: 'KalingaStone Carrara White Quartz Countertop', category: 'Kitchen accessories', brand: 'KalingaStone', spec: '20mm Engineered Non-Porous Quartz', dimensions: 'Sqft Cut-to-Size', unit: 'sqft', costPrice: 380, unitPrice: 490, gstPct: 18, stockQty: 240, minStock: 50, swatchColor: '#F5F4F0', supplierId: vendors[3].id },
    { sku: 'FRN-SOF-01', name: 'INTERIO360 Boucle 3-Seater Architectural Sofa', category: 'Furniture', brand: 'Atelier Living', spec: 'Kiln-Dried Teak Frame + Belgian Boucle', dimensions: '2200 x 920 mm', unit: 'unit', costPrice: 54000, unitPrice: 68500, gstPct: 18, stockQty: 12, minStock: 3, swatchColor: '#D6CEC0', supplierId: vendors[0].id }
  ];

  const materials = [];
  for (const m of materialSpecs) {
    const mat = await prisma.material.upsert({
      where: { sku: m.sku },
      update: m,
      create: m
    });
    materials.push(mat);
  }

  // 5. CRM Leads
  await prisma.lead.createMany({
    data: [
      {
        name: 'Siddharth & Kavya Reddy',
        email: 'siddharth.r@example.com',
        phone: '+91 98860 55112',
        city: 'Bengaluru',
        propertyType: 'Villa',
        areaSqft: 3400,
        budget: 3200000,
        source: 'Website Consultation',
        stage: 'SITE_VISIT',
        assignedTo: 'Ananya Roy',
        followUpDate: '2026-12-03',
        notes: 'Looking for warm minimalist Japanese-Scandinavian villa interior with bespoke fluted oak paneling.'
      },
      {
        name: 'Dr. Neha Kulkarni',
        email: 'neha.k@example.com',
        phone: '+91 99011 22334',
        city: 'Bengaluru',
        propertyType: 'Apartment',
        areaSqft: 1650,
        budget: 1450000,
        source: 'Instagram Portfolio',
        stage: 'QUALIFIED',
        assignedTo: 'Vikramaditya Rao',
        followUpDate: '2026-12-02',
        notes: '3BHK at Prestige Shantiniketan, handover received. Wants quick modular kitchen + wardrobes.'
      },
      {
        name: 'Arjun Kapoor (Studio Workspace)',
        email: 'arjun.kapoor@example.com',
        phone: '+91 98111 78901',
        city: 'Mumbai',
        propertyType: 'Commercial',
        areaSqft: 2200,
        budget: 2400000,
        source: 'Referral',
        stage: 'NEW',
        assignedTo: 'Ananya Roy',
        followUpDate: '2026-12-04',
        notes: 'Boutique fintech office with acoustic meeting pods and warm bronze reception.'
      }
    ]
  });

  // 6. Customer Properties
  const prop1 = await prisma.property.create({
    data: {
      customerId: priya.id,
      name: 'Prestige Lakeside Habitat — Tower 4, 1204',
      propertyType: 'Apartment',
      address: 'Varthur Main Road, Whitefield',
      city: 'Bengaluru',
      state: 'Karnataka',
      pinCode: '560066',
      builtUpArea: 1480,
      carpetArea: 1120,
      floorNumber: 12,
      bedrooms: 2,
      bathrooms: 2,
      hasKitchen: true,
      hasBalcony: true,
      hasUtility: true,
      notes: 'East-facing corner apartment with abundant morning sunlight.'
    }
  });

  const prop2 = await prisma.property.create({
    data: {
      customerId: priya.id,
      name: 'Palm Meadows Courtyard Villa #42',
      propertyType: 'Villa',
      address: 'Ramagondanahalli, Whitefield',
      city: 'Bengaluru',
      state: 'Karnataka',
      pinCode: '560066',
      builtUpArea: 3600,
      carpetArea: 2950,
      floorNumber: 2,
      bedrooms: 4,
      bathrooms: 4,
      hasKitchen: true,
      hasBalcony: true,
      hasUtility: true,
      notes: 'Duplex residence with double-height living room and courtyard deck.'
    }
  });

  const prop3 = await prisma.property.create({
    data: {
      customerId: rahul.id,
      name: 'Indiranagar Loft 202',
      propertyType: 'Apartment',
      address: '12th Main, HAL 2nd Stage, Indiranagar',
      city: 'Bengaluru',
      state: 'Karnataka',
      pinCode: '560038',
      builtUpArea: 920,
      carpetArea: 740,
      floorNumber: 2,
      bedrooms: 1,
      bathrooms: 1,
      hasKitchen: true,
      hasBalcony: true,
      hasUtility: false
    }
  });

  // 7. Projects + Rooms + DesignLayouts + Estimates + Proposals + Tasks + Invoices + Documents
  const defaultLivingLayout = {
    roomLengthFt: 18,
    roomWidthFt: 14,
    wallHeightFt: 10,
    wallColor: '#F7F5F0',
    floorColor: '#C89D66',
    floorType: 'Hardwood Oak',
    items: [
      { id: 'obj-1', type: 'sofa', name: 'Boucle 3-Seater Sofa', category: 'Furniture', xFt: 5.5, yFt: 8.5, wFt: 7.2, dFt: 3.0, hFt: 2.8, rot: 0, color: '#89917D', materialSku: 'FRN-SOF-01' },
      { id: 'obj-2', type: 'table', name: 'Bronze & Travertine Coffee Table', category: 'Furniture', xFt: 7.0, yFt: 5.2, wFt: 4.2, dFt: 2.2, hFt: 1.4, rot: 0, color: '#A88A63', materialSku: 'FLR-BOT-01' },
      { id: 'obj-3', type: 'tv', name: 'Fluted Teak Media Console', category: 'Carpentry', xFt: 5.0, yFt: 0.6, wFt: 8.0, dFt: 1.5, hFt: 1.8, rot: 0, color: '#252522', materialSku: 'VEN-TEAK-02' },
      { id: 'obj-4', type: 'wardrobe', name: 'Tall Crockery & Display Cabinet', category: 'Carpentry', xFt: 0.5, yFt: 2.5, wFt: 2.0, dFt: 5.5, hFt: 7.5, rot: 0, color: '#B8A995', materialSku: 'PLY-BWP-710' },
      { id: 'obj-5', type: 'door', name: 'Main Entrance Teak Door', category: 'Opening', xFt: 14.5, yFt: 0.1, wFt: 3.2, dFt: 0.5, hFt: 7.5, rot: 0, color: '#7A5C3E' },
      { id: 'obj-6', type: 'window', name: 'Balcony French Sliding Glazing', category: 'Opening', xFt: 17.6, yFt: 4.0, wFt: 0.4, dFt: 6.5, hFt: 7.0, rot: 0, color: '#93C5FD' },
      { id: 'obj-7', type: 'light', name: 'Arc Architectural Floor Lamp', category: 'Lighting', xFt: 13.8, yFt: 9.2, wFt: 1.5, dFt: 1.5, hFt: 6.2, rot: 0, color: '#A88A63', materialSku: 'LGT-PHL-01' },
      { id: 'obj-8', type: 'plant', name: 'Fiddle Leaf Fig Planter', category: 'Decor', xFt: 15.2, yFt: 11.2, wFt: 1.8, dFt: 1.8, hFt: 5.0, rot: 0, color: '#5A7258' }
    ]
  };

  const p1 = await prisma.project.create({
    data: {
      projectNumber: 'INT-2026-101',
      name: 'Prestige Habitat Warm Minimalist 2BHK',
      propertyType: 'Apartment',
      location: 'Whitefield, Bengaluru',
      areaSqft: 1120,
      status: 'DESIGN_IN_PROGRESS',
      designStyle: 'Modern Indian Minimalist',
      packageTier: 'Premium',
      budget: 1150000,
      progressPct: 38,
      customerId: priya.id,
      propertyId: prop1.id,
      assignedDesignerId: designer.id,
      assignedPmId: pm.id,
      startDate: '2026-11-12',
      targetEndDate: '2027-01-15',
      rooms: {
        create: [
          { name: 'Living & Dining Lounge', roomType: 'Living Room', lengthFt: 18, widthFt: 14, heightFt: 10, flooringType: 'Porcelain Matte Tile', ceilingType: 'Gypsum Cove Ceiling', wallColor: '#F7F5F0', floorColor: '#C89D66' },
          { name: 'Master Bedroom Suite', roomType: 'Bedroom', lengthFt: 14, widthFt: 12, heightFt: 10, flooringType: 'Engineered Wood', ceilingType: 'Perimeter Strip Ceiling', wallColor: '#F1EFE9', floorColor: '#B89060' },
          { name: 'Parallel Modular Kitchen', roomType: 'Kitchen', lengthFt: 11, widthFt: 8, heightFt: 10, flooringType: 'Anti-Skid Matte Tile', ceilingType: 'Plain Gypsum', wallColor: '#FFFFFF', floorColor: '#D4CFC5' },
          { name: 'Guest Study & Bedroom', roomType: 'Bedroom', lengthFt: 12, widthFt: 10, heightFt: 10, flooringType: 'Porcelain Matte Tile', ceilingType: 'Plain Gypsum', wallColor: '#F7F5F0', floorColor: '#C89D66' }
        ]
      }
    },
    include: { rooms: true }
  });

  await prisma.projectRequirement.create({
    data: {
      projectId: p1.id,
      designStyle: 'Modern Minimalist',
      materialPref: 'Century BWP 710 + Fluted Teak Veneer + Matte Ivory Laminate',
      colourPref: 'Warm Ivory, Charcoal Slate & Brushed Bronze',
      furnitureReq: 'Floating media console, boucle 3-seater sofa, 4-seater travertine dining',
      storageReq: 'Floor-to-ceiling sliding wardrobes with concealed loft storage in both bedrooms',
      kitchenReq: 'Parallel modular kitchen with Carrara quartz countertop and Hafele tandem drawers',
      lightingReq: '3000K warm COB recessed lights and cove profile strips',
      ceilingReq: 'Minimalist perimeter false ceiling without heavy drops',
      civilWork: false,
      electricalWork: true,
      plumbingWork: true,
      timelineWeeks: 8,
      specialNotes: 'Keep living room passage clear for natural cross-ventilation.'
    }
  });

  await prisma.designVersion.create({
    data: {
      projectId: p1.id,
      roomId: p1.rooms[0].id,
      version: 1,
      title: 'Living & Dining Concept v1 — Warm Ivory & Bronze',
      status: 'SUBMITTED',
      canvasData: defaultLivingLayout,
      notes: 'Designed around east balcony light with floating walnut/teak console.',
      createdBy: designer.name
    }
  });

  const p1Prop = await prisma.proposal.create({
    data: {
      proposalNumber: 'PROP-2026-101-V1',
      projectId: p1.id,
      title: 'Prestige Habitat 2BHK — Premium Turnkey Proposal',
      description: 'End-to-end design, modular kitchen, sliding wardrobes, gypsum ceiling, COB lighting & painting.',
      scopeSummary: 'Covers Living & Dining, Master Suite, Modular Kitchen & Guest Study (1,120 sq.ft carpet area).',
      timelineWeeks: 8,
      amount: 1128450,
      status: 'SENT',
      version: 1
    }
  });

  await prisma.task.createMany({
    data: [
      { projectId: p1.id, title: 'Laser Site Measurement & Structural Audit', phase: 'Discovery', category: 'Site Survey', assignee: pm.name, status: 'COMPLETED', progressPct: 100, startDay: 1, durationDay: 3, dueDate: '2026-11-15' },
      { projectId: p1.id, title: '2D Space Planning & Furniture Zoning', phase: 'Design', category: 'Design', assignee: designer.name, status: 'COMPLETED', progressPct: 100, startDay: 4, durationDay: 5, dueDate: '2026-11-20' },
      { projectId: p1.id, title: '3D Photorealistic & Material Signoff', phase: 'Design', category: '3D Visualization', assignee: designer.name, status: 'IN_PROGRESS', progressPct: 75, startDay: 9, durationDay: 6, dueDate: '2026-12-03' },
      { projectId: p1.id, title: 'Proposal Approval & Production Release', phase: 'Commercial', category: 'Approvals', assignee: admin.name, status: 'PENDING', progressPct: 0, startDay: 15, durationDay: 3, dueDate: '2026-12-06' },
      { projectId: p1.id, title: 'Electrical Chasing & Concealed Conduit Work', phase: 'Execution', category: 'Electrical', assignee: 'Rajesh Buildcraft', status: 'PENDING', progressPct: 0, startDay: 18, durationDay: 7, dueDate: '2026-12-13' },
      { projectId: p1.id, title: 'Factory Modular Kitchen & Wardrobe Dispatch', phase: 'Execution', category: 'Carpentry', assignee: 'Apex Interiors Supply', status: 'PENDING', progressPct: 0, startDay: 25, durationDay: 14, dueDate: '2026-12-27' }
    ]
  });

  await prisma.invoice.createMany({
    data: [
      { invoiceNumber: 'INV-2026-001', projectId: p1.id, milestone: 'Design & Booking Retainer (10%)', invoiceType: 'TAX_INVOICE', baseAmount: 95631, gstAmount: 17214, totalAmount: 112845, status: 'PAID', dueDate: '2026-11-14', paidAt: new Date('2026-11-14'), paymentMode: 'Razorpay UPI', transactionRef: 'pay_RZP_9928174A' },
      { invoiceNumber: 'INV-2026-002', projectId: p1.id, milestone: 'Design Signoff & Factory Release (40%)', invoiceType: 'PROFORMA', baseAmount: 382525, gstAmount: 68855, totalAmount: 451380, status: 'DUE', dueDate: '2026-12-06' }
    ]
  });

  await prisma.document.createMany({
    data: [
      { projectId: p1.id, title: 'Builder Floor Plan — Unit 1204 (Measured)', category: 'Floor Plan', fileType: 'PDF', fileUrl: '#floorplan-1204', version: 1, uploadedBy: priya.name },
      { projectId: p1.id, title: 'Site Inspection Photos — Living & Kitchen', category: 'Property Photo', fileType: 'IMAGE', fileUrl: '#site-photos', version: 1, uploadedBy: pm.name }
    ]
  });

  // Project 2 (Approved & In Execution)
  const p2 = await prisma.project.create({
    data: {
      projectNumber: 'INT-2026-094',
      name: 'Palm Meadows Courtyard Villa #42',
      propertyType: 'Villa',
      location: 'Whitefield, Bengaluru',
      areaSqft: 2950,
      status: 'EXECUTION',
      designStyle: 'Luxury Contemporary',
      packageTier: 'Luxury',
      budget: 3450000,
      progressPct: 68,
      customerId: priya.id,
      propertyId: prop2.id,
      assignedDesignerId: designer.id,
      assignedPmId: pm.id,
      startDate: '2026-10-05',
      targetEndDate: '2026-12-28',
      rooms: {
        create: [
          { name: 'Double-Height Living Atrium', roomType: 'Living Room', lengthFt: 24, widthFt: 18, heightFt: 14, flooringType: 'Italian Botticino Marble', ceilingType: 'Architectural Cove', wallColor: '#F7F5F0', floorColor: '#E5DEC9' },
          { name: 'Italian Island Kitchen', roomType: 'Kitchen', lengthFt: 16, widthFt: 14, heightFt: 10, flooringType: 'Italian Marble', ceilingType: 'Gypsum Recessed', wallColor: '#FAF9F5', floorColor: '#E5DEC9' },
          { name: 'Master Suite & Walk-In Closet', roomType: 'Bedroom', lengthFt: 22, widthFt: 16, heightFt: 10, flooringType: 'Natural Oak Wood', ceilingType: 'Profile LED Ceiling', wallColor: '#EFECE4', floorColor: '#B89060' }
        ]
      }
    },
    include: { rooms: true }
  });

  await prisma.designVersion.create({
    data: {
      projectId: p2.id,
      roomId: p2.rooms[0].id,
      version: 2,
      title: 'Villa Atrium Final Locked Layout v2',
      status: 'LOCKED',
      canvasData: { ...defaultLivingLayout, roomLengthFt: 24, roomWidthFt: 18, wallHeightFt: 14, floorColor: '#E5DEC9' },
      notes: 'Customer approved final marble & teak finish.',
      createdBy: designer.name
    }
  });

  await prisma.proposal.create({
    data: {
      proposalNumber: 'PROP-2026-094-V2',
      projectId: p2.id,
      title: 'Palm Meadows Villa — Luxury Turnkey Execution',
      description: 'Complete Italian marble flooring, Rehau acrylic island kitchen, walk-in closets, smart automation.',
      scopeSummary: 'Full 4BHK Villa turnkey scope across 2,950 sq.ft carpet area.',
      timelineWeeks: 12,
      amount: 3420000,
      status: 'APPROVED',
      version: 2,
      approvedAt: new Date('2026-10-12')
    }
  });

  await prisma.invoice.createMany({
    data: [
      { invoiceNumber: 'INV-2026-081', projectId: p2.id, milestone: 'Booking & Design Advance (10%)', invoiceType: 'TAX_INVOICE', baseAmount: 289831, gstAmount: 52169, totalAmount: 342000, status: 'PAID', dueDate: '2026-10-12', paidAt: new Date('2026-10-12'), paymentMode: 'NEFT / RTGS', transactionRef: 'UTR202610128819' },
      { invoiceNumber: 'INV-2026-082', projectId: p2.id, milestone: 'Design Signoff & Procurement (40%)', invoiceType: 'TAX_INVOICE', baseAmount: 1159322, gstAmount: 208678, totalAmount: 1368000, status: 'PAID', dueDate: '2026-10-25', paidAt: new Date('2026-10-25'), paymentMode: 'Razorpay Corporate', transactionRef: 'pay_RZP_7741209B' },
      { invoiceNumber: 'INV-2026-083', projectId: p2.id, milestone: 'Site Installation & Marble Laying (30%)', invoiceType: 'TAX_INVOICE', baseAmount: 869492, gstAmount: 156508, totalAmount: 1026000, status: 'DUE', dueDate: '2026-12-05' },
      { invoiceNumber: 'INV-2026-084', projectId: p2.id, milestone: 'Final Quality Check & Handover (20%)', invoiceType: 'PROFORMA', baseAmount: 579661, gstAmount: 104339, totalAmount: 684000, status: 'UPCOMING', dueDate: '2026-12-28' }
    ]
  });

  await prisma.task.createMany({
    data: [
      { projectId: p2.id, title: 'Italian Botticino Marble Laying & Mirror Polish', phase: 'Civil', category: 'Flooring', assignee: 'Rajesh Buildcraft', status: 'COMPLETED', progressPct: 100, startDay: 1, durationDay: 14, dueDate: '2026-11-10' },
      { projectId: p2.id, title: 'Gyproc False Ceiling & Recessed Linear Lighting', phase: 'Ceiling', category: 'Ceiling', assignee: 'Apex Interiors Supply', status: 'COMPLETED', progressPct: 100, startDay: 15, durationDay: 10, dueDate: '2026-11-22' },
      { projectId: p2.id, title: 'Island Kitchen & Walk-in Wardrobe Carcass Installation', phase: 'Installation', category: 'Carpentry', assignee: 'Apex Interiors Supply', status: 'IN_PROGRESS', progressPct: 72, startDay: 25, durationDay: 16, dueDate: '2026-12-10' },
      { projectId: p2.id, title: 'Final Deep Cleaning, Snag Checklist & Handover', phase: 'Handover', category: 'Quality', assignee: pm.name, status: 'PENDING', progressPct: 0, startDay: 41, durationDay: 5, dueDate: '2026-12-28' }
    ]
  });

  // Project 3 (Rahul)
  await prisma.project.create({
    data: {
      projectNumber: 'INT-2026-108',
      name: 'Indiranagar Nordic Studio Loft',
      propertyType: 'Apartment',
      location: 'Indiranagar, Bengaluru',
      areaSqft: 740,
      status: 'ESTIMATION',
      designStyle: 'Scandinavian',
      packageTier: 'Standard',
      budget: 680000,
      progressPct: 25,
      customerId: rahul.id,
      propertyId: prop3.id,
      assignedDesignerId: designer.id,
      assignedPmId: pm.id,
      startDate: '2026-11-20',
      targetEndDate: '2027-01-10',
      rooms: {
        create: [
          { name: 'Open Loft Living & Bedroom', roomType: 'Living Room', lengthFt: 22, widthFt: 16, heightFt: 10, flooringType: 'Vitrified Tile', ceilingType: 'Minimal Strip', wallColor: '#F7F5F0', floorColor: '#C89D66' },
          { name: 'Compact Straight Kitchen', roomType: 'Kitchen', lengthFt: 10, widthFt: 7, heightFt: 10, flooringType: 'Matte Tile', ceilingType: 'Plain Gypsum', wallColor: '#FFFFFF', floorColor: '#D4CFC5' }
        ]
      }
    }
  });

  // 8. Purchase Orders & Expenses
  await prisma.purchaseOrder.create({
    data: {
      poNumber: 'PO-2026-401',
      projectId: p2.id,
      vendorId: vendors[0].id,
      items: [
        { sku: 'PLY-BWP-710', name: 'CenturyPly Club Prime BWP 710 (18mm)', qty: 65, unit: 'sheet', rate: 2150, amount: 139750 },
        { sku: 'LAM-MER-01', name: 'Merino Anti-Fingerprint Matte Laminate', qty: 70, unit: 'sheet', rate: 1150, amount: 80500 }
      ],
      totalAmount: 220250,
      status: 'RECEIVED',
      expectedDate: '2026-11-18',
      receivedAt: new Date('2026-11-18')
    }
  });

  await prisma.purchaseOrder.create({
    data: {
      poNumber: 'PO-2026-409',
      projectId: p1.id,
      vendorId: vendors[1].id,
      items: [
        { sku: 'HDW-HET-01', name: 'Hettich Sensys 110° Soft-Close Hinge', qty: 48, unit: 'pair', rate: 390, amount: 18720 },
        { sku: 'HDW-HAF-02', name: 'Hafele Matrix Box P Drawer Set', qty: 14, unit: 'set', rate: 2450, amount: 34300 }
      ],
      totalAmount: 53020,
      status: 'ISSUED',
      expectedDate: '2026-12-08'
    }
  });

  await prisma.expense.createMany({
    data: [
      { projectId: p2.id, title: 'Marble Slab Unloading & Site Shifting Labour', category: 'Labour', amount: 18500, paidTo: 'Rajesh Buildcraft', expenseDate: '2026-11-02' },
      { projectId: p2.id, title: 'Whitefield Factory Dispatch Freight', category: 'Transport', amount: 9200, paidTo: 'Metro Logistics', expenseDate: '2026-11-19' },
      { projectId: p1.id, title: '3D Laser Scanning & Site Survey Allowance', category: 'Survey', amount: 4500, paidTo: 'Site Ops Team', expenseDate: '2026-11-13' }
    ]
  });

  // 9. Support Tickets, Notifications, Audit Logs
  await prisma.supportTicket.create({
    data: {
      projectId: p1.id,
      customerId: priya.id,
      subject: 'Requesting warm brass option for kitchen profile handles',
      category: 'Material Change',
      priority: 'NORMAL',
      status: 'OPEN',
      messages: [
        { sender: priya.name, role: 'CUSTOMER', text: 'Can we swap standard matte black handles in the kitchen with brushed bronze knurled pulls?', time: '2026-11-29 11:20' },
        { sender: designer.name, role: 'DESIGNER', text: 'Yes, we have HDW-BRS-03 Brushed Bronze Pulls in stock. I will update the BOM estimate for your review.', time: '2026-11-29 14:05' }
      ]
    }
  });

  await prisma.notification.createMany({
    data: [
      { userId: priya.id, title: 'New Proposal Ready for Review', message: `${p1Prop.title} (v1) has been published for your approval.`, type: 'PROPOSAL' },
      { userId: priya.id, title: 'Invoice INV-2026-083 Due', message: 'Milestone payment for Palm Meadows Villa is scheduled for Dec 5.', type: 'FINANCE' },
      { userId: admin.id, title: 'Low Stock Alert: ACR-GLS-03', message: 'Rehau High-Gloss Acrylic sheets (16 left) are below minimum threshold (20).', type: 'INVENTORY' },
      { userId: admin.id, title: 'New Qualified Lead', message: 'Dr. Neha Kulkarni (3BHK Prestige Shantiniketan) is ready for estimation.', type: 'CRM' }
    ]
  });

  await prisma.auditLog.createMany({
    data: [
      { userId: admin.id, action: 'SYSTEM_SEED', entity: 'System', details: 'Initialized INTERIO360 relational workspace & catalog.' },
      { userId: designer.id, action: 'DESIGN_SUBMITTED', entity: 'DesignVersion', entityId: p1.id, details: 'Submitted Living & Dining Concept v1 for client review.' },
      { userId: priya.id, action: 'PAYMENT_VERIFIED', entity: 'Invoice', entityId: 'INV-2026-001', details: 'Verified ₹1,12,845 retainer payment via Razorpay UPI.' }
    ]
  });

  console.log('Aura Interiors database seeded completely!');
}

export async function seedIfEmpty() {
  const count = await prisma.user.count();
  if (count === 0) {
    console.log('[seed] Empty database detected; running initial seed...');
    await seedDatabase();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  seedDatabase()
    .then(() => prisma.$disconnect())
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
