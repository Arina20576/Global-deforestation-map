"use strict";

const INITIAL_HOTSPOTS = [
  {
    id: "hs-amazon-para",
    name: "Arc of Deforestation (Pará & Mato Grosso)",
    country: "Brazil",
    region: "South America",
    lat: -6.2,
    lon: -54.8,
    severity: "Critical",
    annualLoss: "540,000 ha/yr",
    driver: "Cattle Ranching, Soy & Highway Paving",
    status: "Active Threat",
    biome: "Tropical Moist Broadleaf Forest",
    defaultStratum: "clearcut",
    sourceCitation: "INPE PRODES / Global Forest Watch (UMD Tree Cover Loss, 2024)",
    summary:
      "Rapid canopy clearing along the BR-163 corridor and indigenous buffer zones threatens vital carbon sinks and river ecosystems.",
    isCommunity: false
  },
  {
    id: "hs-cerrado",
    name: "Cerrado Savanna-Forest Mosaic",
    country: "Brazil",
    region: "South America",
    lat: -13.5,
    lon: -46.8,
    severity: "Critical",
    annualLoss: "480,000 ha/yr",
    driver: "Industrial Soy & Land Conversion",
    status: "Active Threat",
    biome: "Tropical Savanna & Gallery Woodland",
    defaultStratum: "clearcut",
    sourceCitation: "INPE DETER-Cerrado & MapBiomas Collection 8 (2024)",
    summary:
      "Brazil's overlooked wooded savanna feeds three major South American river basins yet experiences higher clearing rates than the Amazon.",
    isCommunity: false
  },
  {
    id: "hs-gran-chaco",
    name: "Gran Chaco Dry Forest",
    country: "Paraguay & Argentina",
    region: "South America",
    lat: -22.5,
    lon: -61.5,
    severity: "High",
    annualLoss: "310,000 ha/yr",
    driver: "Beef & Charcoal Clearing",
    status: "Active Threat",
    biome: "Subtropical Dry Broadleaf Forest",
    defaultStratum: "clearcut",
    sourceCitation: "Guyra Paraguay / FAO FRA 2020 Regional Assessment",
    summary:
      "South America's second-largest forest is being fragmented by unpermitted ranching bulldozers and charcoal kilns.",
    isCommunity: false
  },
  {
    id: "hs-congo-drc",
    name: "Congo Basin Peatlands & Cuvette Centrale",
    country: "DR Congo",
    region: "Africa",
    lat: 0.4,
    lon: 21.8,
    severity: "Critical",
    annualLoss: "510,000 ha/yr",
    driver: "Logging Concessions & Oil Exploration",
    status: "Active Threat",
    biome: "Tropical Peat Swamp Forest",
    defaultStratum: "selective_road",
    sourceCitation: "Global Forest Watch / UMD GLAD Alerts (2024)",
    summary:
      "The world's largest tropical peatland locks away billions of tons of carbon; new industrial timber and fossil auctions risk irreversible drying.",
    isCommunity: false
  },
  {
    id: "hs-madagascar-spiny",
    name: "Menabe & Eastern Rainforests",
    country: "Madagascar",
    region: "Africa",
    lat: -19.8,
    lon: 46.9,
    severity: "Critical",
    annualLoss: "95,000 ha/yr",
    driver: "Slash-and-Burn & Illegal Rosewood",
    status: "Active Threat",
    biome: "Tropical Dry & Humid Endemic Forest",
    defaultStratum: "selective_road",
    sourceCitation: "NASA FIRMS / Global Forest Watch Country Profile (2024)",
    summary:
      "Endemic lemur habitats and baobab corridors face escalating wildfire encroachment and illicit hardwood extraction.",
    isCommunity: false
  },
  {
    id: "hs-mau-kenya",
    name: "Mau Forest Water Tower",
    country: "Kenya",
    region: "Africa",
    lat: -0.5,
    lon: 35.6,
    severity: "Protected",
    annualLoss: "Recovering (Ban Active)",
    driver: "Historical Encroachment & Charcoal",
    status: "Protected",
    biome: "Afromontane Closed-Canopy Forest",
    defaultStratum: "subthreshold_gap",
    sourceCitation: "Kenya Forest Service / UNEP Montane Assessment (2023)",
    summary:
      "Kenya's largest closed-canopy montane forest supplies 12 major rivers; community rangers and legal bans are actively recovering cleared blocks.",
    isCommunity: false
  },
  {
    id: "hs-borneo-kalimantan",
    name: "Central & East Kalimantan",
    country: "Indonesia",
    region: "Asia",
    lat: -0.8,
    lon: 114.2,
    severity: "Critical",
    annualLoss: "260,000 ha/yr",
    driver: "Palm Oil, Coal Mining & Pulpwood",
    status: "Active Threat",
    biome: "Lowland Dipterocarp & Peat Forest",
    defaultStratum: "clearcut",
    sourceCitation: "Nusantara Atlas / Hansen et al. UMD (2024)",
    summary:
      "Lowland dipterocarp and peat swamp forests vital for Bornean orangutans are pressured by plantation expansion and open-pit coal.",
    isCommunity: false
  },
  {
    id: "hs-sumatra-leuser",
    name: "Leuser Ecosystem",
    country: "Indonesia",
    region: "Asia",
    lat: 3.6,
    lon: 97.4,
    severity: "Critical",
    annualLoss: "74,000 ha/yr",
    driver: "Illegal Roads & Palm Oil",
    status: "Active Threat",
    biome: "Tropical Montane & Lowland Rainforest",
    defaultStratum: "selective_road",
    sourceCitation: "GFW RADD Radar Alerts / HAkA Aceh Monitoring (2024)",
    summary:
      "The last place on Earth where orangutans, rhinos, tigers, and elephants coexist in the wild faces renewed road-building proposals.",
    isCommunity: false
  },
  {
    id: "hs-mekong-prey-lang",
    name: "Prey Lang Wildlife Sanctuary",
    country: "Cambodia",
    region: "Asia",
    lat: 13.1,
    lon: 105.5,
    severity: "High",
    annualLoss: "42,000 ha/yr",
    driver: "Illegal Luxury Timber & Agro-Concessions",
    status: "Active Threat",
    biome: "Lowland Evergreen Rainforest",
    defaultStratum: "selective_road",
    sourceCitation: "Prey Lang Community Network / GFW (2024)",
    summary:
      "Mainland Southeast Asia's largest remaining lowland evergreen forest is patrolled by local Kuy communities against illicit chainsaws.",
    isCommunity: false
  },
  {
    id: "hs-tongass",
    name: "Tongass Temperate Rainforest",
    country: "United States (Alaska)",
    region: "North America",
    lat: 56.8,
    lon: -133.6,
    severity: "High",
    annualLoss: "14,000 ha/yr",
    driver: "Old-Growth Clearcutting & Logging Roads",
    status: "Active Threat",
    biome: "Coastal Temperate Rainforest",
    defaultStratum: "clearcut",
    sourceCitation: "USDA Forest Service FIA / GFW Temperate Layer (2024)",
    summary:
      "North America's largest national forest stores massive old-growth cedar and spruce carbon reserves threatened by roadless rule rollbacks.",
    isCommunity: false
  },
  {
    id: "hs-fairy-creek",
    name: "Vancouver Island Old-Growth",
    country: "Canada",
    region: "North America",
    lat: 48.6,
    lon: -124.3,
    severity: "High",
    annualLoss: "38,000 ha/yr",
    driver: "Industrial Timber Harvesting",
    status: "Active Threat",
    biome: "Pacific Temperate Old-Growth",
    defaultStratum: "clearcut",
    sourceCitation: "BC Ministry of Forests Cutblock Registry / GFW (2024)",
    summary:
      "Ancient Douglas fir and red cedar watersheds face ongoing cut-block approvals despite provincial deferral pledges.",
    isCommunity: false
  },
  {
    id: "hs-carpathians",
    name: "Southern Carpathian Old-Growth",
    country: "Romania",
    region: "Europe",
    lat: 45.6,
    lon: 24.8,
    severity: "Critical",
    annualLoss: "29,000 ha/yr",
    driver: "Illegal Logging & Paper Trail Fraud",
    status: "Active Threat",
    biome: "Temperate Beech & Spruce Virgin Forest",
    defaultStratum: "selective_road",
    sourceCitation: "SUMAL 2.0 / Greenpeace & ESA Sentinel-2 Corridor Audit (2024)",
    summary:
      "Europe's largest intact temperate virgin forest outside Russia is losing ancient beech stands to falsified timber transport permits.",
    isCommunity: false
  },
  {
    id: "hs-bialowieza",
    name: "Białowieża Primeval Forest",
    country: "Poland & Belarus",
    region: "Europe",
    lat: 52.7,
    lon: 23.8,
    severity: "Protected",
    annualLoss: "Protected Zone",
    driver: "Commercial Logging Halted (Monitoring)",
    status: "Protected",
    biome: "European Lowland Primeval Mixed Forest",
    defaultStratum: "seasonal_leafoff",
    sourceCitation: "UNESCO World Heritage / CJEU Case C-441/17 Compliance",
    summary:
      "After massive European citizen petitions and court rulings, large-scale commercial logging was halted; buffer zones remain monitored.",
    isCommunity: false
  },
  {
    id: "hs-tarkine",
    name: "takayna / Tarkine Rainforest",
    country: "Australia (Tasmania)",
    region: "Oceania",
    lat: -41.6,
    lon: 145.2,
    severity: "High",
    annualLoss: "16,000 ha/yr",
    driver: "Native Forest Logging & Tailings Dams",
    status: "Active Threat",
    biome: "Cool-Temperate Myrtle Beech Rainforest",
    defaultStratum: "clearcut",
    sourceCitation: "Tasmanian Forest Practices Authority / GFW (2024)",
    summary:
      "Australia's largest cool-temperate rainforest faces active clearfelling coupes and proposed heavy-metal mine tailings.",
    isCommunity: false
  }
];

const INITIAL_PETITIONS = [
  {
    id: "pet-amazon-zero",
    hotspotId: "hs-amazon-para",
    title: "Enforce Zero Illegal Deforestation Along BR-163 & Indigenous Lands",
    region: "South America",
    country: "Brazil",
    target: "Brazilian Ministry of Environment & IBAMA",
    signatures: 184250,
    goal: 200000,
    status: "Near Goal",
    description:
      "Demand permanent satellite-backed moratoriums, land-grabbing prosecutions, and full boundary enforcement across Pará's indigenous reserves.",
    isCommunity: false
  },
  {
    id: "pet-cerrado-soy",
    hotspotId: "hs-cerrado",
    title: "Extend the Soy Moratorium to Protect the Cerrado Forest-Savanna",
    region: "South America",
    country: "Brazil",
    target: "Global Agribusiness Buyers & Ministry of Agriculture",
    signatures: 92400,
    goal: 120000,
    status: "Urgent",
    description:
      "Require commodity traders to halt all purchases linked to cleared native vegetation in the Cerrado biome immediately.",
    isCommunity: false
  },
  {
    id: "pet-chaco-stop",
    hotspotId: "hs-gran-chaco",
    title: "Stop Bulldozer Clearing in the Gran Chaco Jaguar Corridor",
    region: "South America",
    country: "Paraguay & Argentina",
    target: "Paraguay INFONA & Argentina Forestry Directorate",
    signatures: 61800,
    goal: 100000,
    status: "Trending",
    description:
      "Freeze new land-clearing permits in the Dry Chaco and mandate transparent supply-chain tracking for export beef and charcoal.",
    isCommunity: false
  },
  {
    id: "pet-congo-peat",
    hotspotId: "hs-congo-drc",
    title: "Cancel Oil & Logging Concessions Over Congo Basin Peatlands",
    region: "Africa",
    country: "DR Congo",
    target: "DRC Ministry of Hydrocarbons & Environment",
    signatures: 241900,
    goal: 250000,
    status: "Near Goal",
    description:
      "Protect 30 billion metric tons of peatland carbon by permanently removing Cuvette Centrale forest blocks from auction.",
    isCommunity: false
  },
  {
    id: "pet-madagascar-rosewood",
    hotspotId: "hs-madagascar-spiny",
    title: "Fund Community Firebreaks & Ban Rosewood Exports in Menabe",
    region: "Africa",
    country: "Madagascar",
    target: "Madagascar Ministry of Environment & CITES",
    signatures: 44300,
    goal: 75000,
    status: "Urgent",
    description:
      "Equip local village forest patrols and tighten port inspections to stop illegal rosewood and baobab corridor clearing.",
    isCommunity: false
  },
  {
    id: "pet-mau-recovery",
    hotspotId: "hs-mau-kenya",
    title: "Expand Indigenous Ogiek Guardianship Across the Mau Forest Complex",
    region: "Africa",
    country: "Kenya",
    target: "Kenya Forest Service & County Governments",
    signatures: 50000,
    goal: 50000,
    status: "Victory",
    description:
      "Formalized community co-management and halted 14 illegal charcoal and timber encroachment zones in the Mau Water Tower.",
    isCommunity: false
  },
  {
    id: "pet-borneo-orangutan",
    hotspotId: "hs-borneo-kalimantan",
    title: "Moratorium on Primary Peatland Clearing in Central Kalimantan",
    region: "Asia",
    country: "Indonesia",
    target: "Indonesian Ministry of Environment and Forestry",
    signatures: 138700,
    goal: 150000,
    status: "Near Goal",
    description:
      "Revoke unplanted pulpwood and palm concessions overlapping orangutan habitats and restore drainage-damaged peat swamps.",
    isCommunity: false
  },
  {
    id: "pet-leuser-roads",
    hotspotId: "hs-sumatra-leuser",
    title: "Reject Highway & Dam Projects Inside the Leuser Ecosystem",
    region: "Asia",
    country: "Indonesia",
    target: "Aceh Provincial Government & National Spatial Planning Board",
    signatures: 112600,
    goal: 150000,
    status: "Urgent",
    description:
      "Keep the Leuser Ecosystem's core intact by cancelling bisecting roads that open Sumatran tiger and rhino refuges to poachers.",
    isCommunity: false
  },
  {
    id: "pet-prey-lang",
    hotspotId: "hs-mekong-prey-lang",
    title: "Protect Kuy Forest Defenders & Halt Illegal Logging in Prey Lang",
    region: "Asia",
    country: "Cambodia",
    target: "Cambodian Ministry of Environment",
    signatures: 53100,
    goal: 80000,
    status: "Trending",
    description:
      "Restore legal patrol access for indigenous Kuy forest monitors and shut down illicit sawmills surrounding Prey Lang.",
    isCommunity: false
  },
  {
    id: "pet-tongass-roadless",
    hotspotId: "hs-tongass",
    title: "Make the Roadless Rule Permanent for the Tongass Rainforest",
    region: "North America",
    country: "United States",
    target: "USDA Forest Service",
    signatures: 168400,
    goal: 200000,
    status: "Trending",
    description:
      "Codify permanent protection for 9 million acres of roadless old-growth spruce, hemlock, and cedar in Southeast Alaska.",
    isCommunity: false
  },
  {
    id: "pet-fairy-creek",
    hotspotId: "hs-fairy-creek",
    title: "End All Old-Growth Logging Across British Columbia Watersheds",
    region: "North America",
    country: "Canada",
    target: "BC Ministry of Forests & Federal Environment Ministry",
    signatures: 119200,
    goal: 150000,
    status: "Urgent",
    description:
      "Replace temporary logging deferrals with legally binding protection and transition forestry jobs to second-growth wood.",
    isCommunity: false
  },
  {
    id: "pet-carpathians-radar",
    hotspotId: "hs-carpathians",
    title: "Mandatory GPS & Satellite Tracking for All Carpathian Timber Trucks",
    region: "Europe",
    country: "Romania",
    target: "Romanian Ministry of Environment & European Commission",
    signatures: 146800,
    goal: 150000,
    status: "Near Goal",
    description:
      "Close loopholes in the SUMAL timber tracking system and establish strict no-cut reserves for all remaining virgin Carpathian forests.",
    isCommunity: false
  },
  {
    id: "pet-eu-deforestation",
    hotspotId: "hs-carpathians",
    title: "Enforce Strict Zero-Deforestation Import Rules Without Delays",
    region: "Europe",
    country: "European Union",
    target: "European Parliament & Council",
    signatures: 215000,
    goal: 250000,
    status: "Trending",
    description:
      "Require full geolocation proof so timber, beef, soy, palm oil, cocoa, and coffee sold in Europe never drive global forest clearing.",
    isCommunity: false
  },
  {
    id: "pet-bialowieza-win",
    hotspotId: "hs-bialowieza",
    title: "Maintain UNESCO Total Protection for Białowieża Primeval Forest",
    region: "Europe",
    country: "Poland",
    target: "Polish Ministry of Climate and Environment",
    signatures: 180000,
    goal: 180000,
    status: "Victory",
    description:
      "Citizen pressure and EU Court compliance permanently ended commercial clear-felling in Europe's oldest lowland woodland.",
    isCommunity: false
  },
  {
    id: "pet-tarkine-park",
    hotspotId: "hs-tarkine",
    title: "Declare takayna / Tarkine a World Heritage National Park",
    region: "Oceania",
    country: "Australia",
    target: "Australian Federal & Tasmanian Governments",
    signatures: 78500,
    goal: 100000,
    status: "Urgent",
    description:
      "Stop native forest logging coupes and protect ancient myrtle beech rainforests under Indigenous-led World Heritage status.",
    isCommunity: false
  },
  {
    id: "pet-global-indigenous",
    hotspotId: "hs-amazon-para",
    title: "Direct Climate Finance to Indigenous Forest Guardians Worldwide",
    region: "South America",
    country: "Global Coalition",
    target: "UN Climate Finance & Multilateral Development Banks",
    signatures: 88900,
    goal: 100000,
    status: "Near Goal",
    description:
      "Studies prove indigenous-managed forests have the lowest deforestation rates—route 50% of forest funds directly to local communities.",
    isCommunity: false
  }
];

const CURRENT_PROJECTS = [
  {
    id: "proj-amazon-sat",
    title: "Amazon Rapid-Response Canopy Radar",
    category: "Monitoring",
    region: "South America",
    location: "Pará & Amazonas, Brazil",
    metric: "1.4M ha monitored daily",
    partner: "Indigenous Territory Patrol Network",
    description:
      "Cloud-penetrating radar alerts pinpoint new illegal logging roads within 48 hours and send GPS coordinates to local forest guardians and prosecutors.",
    hotspotId: "hs-amazon-para"
  },
  {
    id: "proj-congo-peat-shield",
    title: "Cuvette Centrale Peatland Shield",
    category: "Protection",
    region: "Africa",
    location: "DR Congo & Republic of Congo",
    metric: "850,000 ha protected",
    partner: "Central Africa Peat Coalition",
    description:
      "Legal mapping, community land titling, and sustainable non-timber livelihoods that keep intact swamp forests free from industrial logging.",
    hotspotId: "hs-congo-drc"
  },
  {
    id: "proj-mau-replant",
    title: "Mau Forest Native Corridor Restoration",
    category: "Reforestation",
    region: "Africa",
    location: "Rift Valley, Kenya",
    metric: "3.2M native seedlings planted",
    partner: "Ogiek & Rift Watershed Alliance",
    description:
      "Community nurseries cultivate 28 indigenous highland tree species to reconnect fragmented elephant and river headwater corridors.",
    hotspotId: "hs-mau-kenya"
  },
  {
    id: "proj-leuser-rangers",
    title: "Leuser Acoustic Chainsaw Detection",
    category: "Monitoring",
    region: "Asia",
    location: "Aceh & North Sumatra, Indonesia",
    metric: "420 solar sensors deployed",
    partner: "Sumatran Wildlife Guard",
    description:
      "Solar-powered canopy microphones identify chainsaw signatures in real time, allowing ranger teams to intercept illegal clearing early.",
    hotspotId: "hs-sumatra-leuser"
  },
  {
    id: "proj-carpathian-sanctuary",
    title: "Carpathian Virgin Beech Reserve Fund",
    category: "Protection",
    region: "Europe",
    location: "Făgăraș & Maramureș, Romania",
    metric: "65,000 ha secured",
    partner: "Carpathian Wilderness Watch",
    description:
      "Purchases threatened private forest parcels from timber auctions and places them under permanent non-intervention conservation covenants.",
    hotspotId: "hs-carpathians"
  },
  {
    id: "proj-borneo-rewet",
    title: "Kalimantan Peatland Rewetting & Replanting",
    category: "Reforestation",
    region: "Asia",
    location: "Central Kalimantan, Indonesia",
    metric: "120,000 ha rewetted",
    partner: "Borneo Peat Restoration Lab",
    description:
      "Blocks old plantation drainage canals to raise water tables, prevent catastrophic peat fires, and replant native swamp forest species.",
    hotspotId: "hs-borneo-kalimantan"
  }
];

module.exports = {
  INITIAL_HOTSPOTS,
  INITIAL_PETITIONS,
  CURRENT_PROJECTS
};
