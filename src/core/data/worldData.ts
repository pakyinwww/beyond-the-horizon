import type {
  GoodDef,
  Landmark,
  Port,
  PortFacilityId,
  PortMarketEntry,
  RegionId,
  ShipClass,
} from '../types';

export const WORLD_WIDTH = 3200;
export const WORLD_HEIGHT = 1600;
export const FOG_COLS = 160;
export const FOG_ROWS = 80;
export const DOCK_DISTANCE = 48;
export const LANDMARK_DISCOVER_DISTANCE = 72;
export const PORT_DISCOVER_DISTANCE = 155;

export const REGION_META: Record<
  RegionId,
  { name: string; color: string; danger: string }
> = {
  inner_sea: {
    name: '內海貿易圈',
    color: '#5c7a6b',
    danger: '平穩近海',
  },
  trade_winds: {
    name: '信風群島',
    color: '#8c6d3f',
    danger: '強風走廊',
  },
  spice_reefs: {
    name: '香料礁海',
    color: '#8f3f2e',
    danger: '遠洋高利區',
  },
};

export const SHIP_CLASSES: Record<string, ShipClass> = {
  caravel: {
    id: 'caravel',
    name: '拉丁輕帆船',
    sailType: 'lateen',
    maxHp: 100,
    baseSpeed: 68,
    totalCapacity: 110,
    minCrew: 8,
    maxCrew: 26,
    price: 2200,
    description: '吃水淺、善於搶逆風的探索帆船，適合開荒與短中程貿易。',
  },
  schooner: {
    id: 'schooner',
    name: '快帆縱桅船',
    sailType: 'lateen',
    maxHp: 120,
    baseSpeed: 84,
    totalCapacity: 140,
    minCrew: 12,
    maxCrew: 34,
    price: 5400,
    description: '航速極快的遠洋探險船，能迅速穿越逆風海峽。',
  },
  carrack: {
    id: 'carrack',
    name: '卡拉克商船',
    sailType: 'mixed',
    maxHp: 180,
    baseSpeed: 58,
    totalCapacity: 240,
    minCrew: 18,
    maxCrew: 55,
    price: 8800,
    description: '高船舷、大貨艙的遠洋主力商船，兼顧順風速度與耐波性。',
  },
  galleon: {
    id: 'galleon',
    name: '遠洋蓋倫船',
    sailType: 'square',
    maxHp: 260,
    baseSpeed: 62,
    totalCapacity: 380,
    minCrew: 28,
    maxCrew: 85,
    price: 18500,
    description: '龐大的遠洋巨艦，順信風時無人能敵，是香料貿易的終極載具。',
  },
};

export const GOODS: Record<string, GoodDef> = {
  wheat: {
    id: 'wheat',
    name: '小麥',
    category: 'staple',
    basePrice: 28,
    originRegions: ['inner_sea'],
    description: '內海沿岸盛產的基礎穀物，價格平穩。',
  },
  olive_oil: {
    id: 'olive_oil',
    name: '橄欖油',
    category: 'staple',
    basePrice: 46,
    originRegions: ['inner_sea'],
    description: '裝在雙耳陶瓶中的清澈油品，遠洋港口頗受歡迎。',
  },
  wine: {
    id: 'wine',
    name: '陳年葡萄酒',
    category: 'craft',
    basePrice: 72,
    originRegions: ['inner_sea'],
    description: '索拉里亞山丘釀造的紅酒，在熱帶群島能賣出好價錢。',
  },
  textiles: {
    id: 'textiles',
    name: '精織毛呢',
    category: 'craft',
    basePrice: 95,
    originRegions: ['inner_sea'],
    description: '維羅納工坊出品的厚實織品，跨海域需求旺盛。',
  },
  timber: {
    id: 'timber',
    name: '船用橡木',
    category: 'staple',
    basePrice: 54,
    originRegions: ['inner_sea'],
    description: '造船必備良材，在缺乏森林的環礁港極為搶手。',
  },
  sugar: {
    id: 'sugar',
    name: '精煉蔗糖',
    category: 'craft',
    basePrice: 118,
    originRegions: ['trade_winds'],
    description: '信風群島種植園的白色黃金，運回內海利潤豐厚。',
  },
  indigo: {
    id: 'indigo',
    name: '靛藍染料',
    category: 'luxury',
    basePrice: 155,
    originRegions: ['trade_winds'],
    description: '色澤深邃的天然染料，內海織布商願意出高價收購。',
  },
  pearls: {
    id: 'pearls',
    name: '南洋珍珠',
    category: 'luxury',
    basePrice: 240,
    originRegions: ['trade_winds'],
    description: '珊瑚尖塔採珠人潛海採獲的圓潤明珠。',
  },
  amber: {
    id: 'amber',
    name: '海琥珀',
    category: 'luxury',
    basePrice: 210,
    originRegions: ['trade_winds'],
    description: '包裹著遠古氣泡的溫潤寶石，收藏家夢寐以求。',
  },
  cinnamon: {
    id: 'cinnamon',
    name: '錫蘭肉桂',
    category: 'spice',
    basePrice: 310,
    originRegions: ['spice_reefs'],
    description: '香氣濃烈的珍稀香料，運回內海可翻倍獲利。',
  },
  pepper: {
    id: 'pepper',
    name: '黑胡椒',
    category: 'spice',
    basePrice: 275,
    originRegions: ['spice_reefs'],
    description: '被譽為「黑色黃金」的遠洋香料，貴族餐桌必備。',
  },
  silk: {
    id: 'silk',
    name: '雲錦絲綢',
    category: 'luxury',
    basePrice: 390,
    originRegions: ['spice_reefs'],
    description: '輕若煙霧的東方絲織品，跨海貿易的頂級暴利商品。',
  },
};

export const GOOD_LIST: GoodDef[] = Object.values(GOODS);

// Equirectangular projection, with the antimeridian at the chart seam.
export function project(lon: number, lat: number) {
  return { x: ((lon + 180) / 360) * WORLD_WIDTH, y: ((90 - lat) / 180) * WORLD_HEIGHT };
}

const ALL_FACILITIES: PortFacilityId[] = [
  'market',
  'tavern',
  'shipyard',
  'guild',
  'governor',
  'bank',
  'inn',
];

function createMarket(specialties: string[]): PortMarketEntry[] {
  return specialties.map((goodId) => ({
    goodId,
    stock: 45,
    maxStock: 60,
    priceModifier: 1.0,
    isSpecialty: true,
  }));
}

export function createInitialPorts(): Port[] {
  return [
    {
      id: 'solaria',
      name: '索拉里亞港',
      subtitle: '內海王冠母港',
      region: 'inner_sea',
      pos: project(-9.65, 38.65),
      discovered: true,
      commercialLevel: 3,
      industrialLevel: 3,
      facilities: ALL_FACILITIES,
      market: createMarket(['wheat', 'olive_oil', 'wine']),
      description:
        '古老的白色石造海港，也是你啟航的起點。這裡對來自遠洋群島的蔗糖、染料與香料開價極高。',
    },
    {
      id: 'verona_bay',
      name: '維羅納灣',
      subtitle: '工匠與織布之城',
      region: 'inner_sea',
      pos: project(5.3, 43.15),
      discovered: true,
      commercialLevel: 3,
      industrialLevel: 4,
      facilities: ALL_FACILITIES,
      market: createMarket(['textiles', 'olive_oil', 'wheat']),
      description:
        '內海北岸繁華的手工業重鎮，盛產精織毛呢，工坊急需來自信風群島的靛藍染料。',
    },
    {
      id: 'oakhaven',
      name: '橡木良港',
      subtitle: '造船林場海灣',
      region: 'inner_sea',
      pos: project(-4.9, 48.15),
      discovered: false,
      commercialLevel: 2,
      industrialLevel: 3,
      facilities: ALL_FACILITIES,
      market: createMarket(['timber', 'wheat', 'wine']),
      description:
        '坐落於蒼翠橡樹半島北岸的良港，優質船材價格實惠，常有冒險者在此整備遠航。',
    },
    {
      id: 'zephyr_cove',
      name: '西風岬',
      subtitle: '信風前哨站',
      region: 'trade_winds',
      pos: project(-16.8, 28.6),
      discovered: false,
      commercialLevel: 2,
      industrialLevel: 2,
      facilities: ALL_FACILITIES,
      market: createMarket(['sugar', 'indigo']),
      description:
        '終年吹拂穩定東風的群島門戶，種植園遍布山坡，對內海葡萄酒與毛呢需求甚殷。',
    },
    {
      id: 'coral_spire',
      name: '珊瑚尖塔',
      subtitle: '珍珠貿易集散地',
      region: 'trade_winds',
      pos: project(-59.85, 13.1),
      discovered: false,
      commercialLevel: 3,
      industrialLevel: 2,
      facilities: ALL_FACILITIES,
      market: createMarket(['pearls', 'sugar']),
      description:
        '建於碧藍瀉湖畔的珊瑚石港城，盛產南洋珍珠，急缺堅固的船用橡木與穀物。',
    },
    {
      id: 'amber_arch',
      name: '琥珀拱門',
      subtitle: '南海秘寶港',
      region: 'trade_winds',
      pos: project(18.2, -34.5),
      discovered: false,
      commercialLevel: 2,
      industrialLevel: 2,
      facilities: ALL_FACILITIES,
      market: createMarket(['amber', 'indigo']),
      description:
        '以天然海蝕岩拱門聞名的隱蔽港口，潮退時海岸常能拾得海琥珀。',
    },
    {
      id: 'cinnamon_atoll',
      name: '肉桂環礁',
      subtitle: '香料之海門戶',
      region: 'spice_reefs',
      pos: project(79.5, 6.7),
      discovered: false,
      commercialLevel: 3,
      industrialLevel: 2,
      facilities: ALL_FACILITIES,
      market: createMarket(['cinnamon', 'pepper']),
      description:
        '空氣中瀰漫辛香氣息的遠洋大港，只要將這裡的肉桂與胡椒運回內海，便能一夜致富。',
    },
    {
      id: 'jade_citadel',
      name: '翡翠要塞',
      subtitle: '東方絲綢王城',
      region: 'spice_reefs',
      pos: project(113.9, 21.95),
      discovered: false,
      commercialLevel: 4,
      industrialLevel: 4,
      facilities: ALL_FACILITIES,
      market: createMarket(['silk', 'pepper', 'cinnamon']),
      description:
        '位於亞洲東南海岸的宏偉古城，雲錦絲綢舉世無雙，唯有備足補給的遠洋船長能抵達。',
    },
  ];
}

export function createInitialLandmarks(): Landmark[] {
  return [
    {
      id: 'sunken_sundial',
      name: '沉沒日晷遺跡',
      pos: project(-25, 36),
      discovered: false,
      rewardGold: 450,
      rewardFame: 80,
      description:
        '淺海礁盤上矗立著半淹沒的古代青銅日晷，刻滿失傳的星象刻度。',
    },
    {
      id: 'whale_graveyard',
      name: '巨鯨骨礁',
      pos: project(-38, -54),
      discovered: false,
      rewardGold: 750,
      rewardFame: 140,
      description:
        '數十具遠古巨鯨骸骨形成的白色淺灘，是傳說中海流交會的神秘之地。',
    },
    {
      id: 'boiling_eye',
      name: '沸騰海眼',
      pos: project(156, -18),
      discovered: false,
      rewardGold: 950,
      rewardFame: 180,
      description:
        '海底火山不斷噴湧溫暖氣泡與硫磺霧氣，遠望如同一隻凝視天空的巨眼。',
    },
    {
      id: 'ancient_lighthouse',
      name: '失落古燈塔',
      pos: project(-19, 63),
      discovered: false,
      rewardGold: 850,
      rewardFame: 160,
      description:
        '孤島懸崖上的古老黑曜石塔樓，塔頂水晶在晴日仍能折射出耀眼光束。',
    },
  ];
}
