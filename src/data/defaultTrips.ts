import type { Trip } from '../types/itinerary';

export const DEFAULT_TRIPS: Trip[] = [
  {
    id: 'trip-tokyo-spring',
    name: '東京五天四夜慢旅',
    startDate: '2026-04-10',
    updatedAt: 1775800000000,
    days: [
      {
        id: 'day-1',
        title: '抵達成田・淺草下町散步',
        items: [
          {
            id: 'item-1-1',
            time: '12:30',
            endTime: '13:45',
            location: '成田國際機場 第二航廈',
            notes: '領取預訂的 Suica 與 eSIM 開通，搭乘 Skyliner 前往上野轉乘銀座線。',
          },
          {
            id: 'item-1-2',
            time: '15:00',
            endTime: '15:40',
            location: '淺草飯店 Check-in 寄放行李',
            notes: '先辦理入住放好大件行李，輕裝出發散步，確認隔天早餐券時間。',
          },
          {
            id: 'item-1-3',
            time: '16:15',
            endTime: '18:00',
            location: '淺草寺雷門・仲見世通',
            notes: '避開正中午人潮，傍晚點燈後更好拍。推薦買現烤人形燒與抹茶冰淇淋。',
          },
          {
            id: 'item-1-4',
            time: '18:30',
            endTime: '20:00',
            location: '隅田川公園・晴空塔夜景散步',
            notes: '沿著隅田川步道走過吾妻橋，晚餐吃合羽橋附近的老字號洋食或壽喜燒。',
          },
        ],
      },
      {
        id: 'day-2',
        title: '明治神宮・表參道設計散步',
        items: [
          {
            id: 'item-2-1',
            time: '08:30',
            endTime: '10:15',
            location: '明治神宮',
            notes: '早晨森林空氣最好，從原宿站南口進入參道，順道參觀御苑。',
          },
          {
            id: 'item-2-2',
            time: '10:45',
            endTime: '12:15',
            location: '表參道咖啡館早午餐',
            notes: '預約靠窗露台座位，休息補水後逛貓街周邊選物店。',
          },
          {
            id: 'item-2-3',
            time: '13:30',
            endTime: '16:30',
            location: '根津美術館與南青山巷弄',
            notes: '確認特展門票 QR Code，庭園茶室記得提前看候位人數。',
          },
          {
            id: 'item-2-4',
            time: '17:30',
            endTime: '19:30',
            location: 'SHIBUYA SKY 展望台',
            notes: '日落前 30 分鐘入場（17:20–17:40 梯次），不可攜帶腳架與帽子。',
          },
        ],
      },
      {
        id: 'day-3',
        title: '鎌倉江之電一日海景',
        items: [
          {
            id: 'item-3-1',
            time: '08:15',
            endTime: '09:30',
            location: '新宿站搭乘小田急線前往藤澤',
            notes: '在站內購買「江之島−鎌倉周遊券」，車上可補眠休息。',
          },
          {
            id: 'item-3-2',
            time: '10:15',
            endTime: '12:00',
            location: '長谷寺・鎌倉大佛',
            notes: '先搭江之電至長谷站，長谷寺展望台可遠眺由比濱海灣。',
          },
          {
            id: 'item-3-3',
            time: '12:30',
            endTime: '14:00',
            location: '七里濱海景午餐',
            notes: '吻仔魚蓋飯與海景鬆餅二選一，留意週三公休店家。',
          },
          {
            id: 'item-3-4',
            time: '15:00',
            endTime: '17:30',
            location: '鎌倉高校前平交道・江之島夕陽',
            notes: '拍照請留意來車與行人動線；回程可於江之島吃章魚仙貝。',
          },
        ],
      },
      {
        id: 'day-4',
        title: '清澄白河咖啡與銀座書店',
        items: [
          {
            id: 'item-4-1',
            time: '09:30',
            endTime: '11:30',
            location: '清澄庭園・木場公園咖啡烘焙坊',
            notes: '帶回一包單品濾掛咖啡當伴手禮，順便逛現代美術館。',
          },
          {
            id: 'item-4-2',
            time: '13:00',
            endTime: '16:00',
            location: '銀座伊東屋・GINZA SIX 蔦屋書店',
            notes: '採買文具、手帳貼紙與設計雜誌，頂樓花園可免費休憩。',
          },
          {
            id: 'item-4-3',
            time: '18:00',
            endTime: '20:30',
            location: '東京車站一番街・丸之內仲通點燈',
            notes: '最後採購伴手禮，預留時間整理行李箱重量。',
          },
        ],
      },
      {
        id: 'day-5',
        title: '築地早市與返程',
        items: [
          {
            id: 'item-5-1',
            time: '08:00',
            endTime: '10:00',
            location: '築地場外市場',
            notes: '玉子燒、海鮮丼與現磨抹茶，多準備現金較方便點餐。',
          },
          {
            id: 'item-5-2',
            time: '11:30',
            endTime: '13:00',
            location: '回飯店領行李前往機場',
            notes: '起飛前 2.5 小時抵達成田機場辦理退稅與托運。',
          },
        ],
      },
    ],
  },
  {
    id: 'trip-tainan-weekend',
    name: '台南三天兩夜美食古蹟',
    startDate: '2026-05-01',
    updatedAt: 1775800001000,
    days: [
      {
        id: 'tn-day-1',
        title: '中西區老屋與美術館',
        items: [
          {
            id: 'tn-1-1',
            time: '10:30',
            endTime: '12:00',
            location: '台南高鐵站轉乘沙崙線進市區',
            notes: '先到台南火車站旁租借機車，檢查安全帽與雨衣。',
          },
          {
            id: 'tn-1-2',
            time: '12:30',
            endTime: '14:00',
            location: '國華街・永樂市場小吃巡禮',
            notes: '碗粿、春捲、白糖粿分食著吃，留胃給下午甜點。',
          },
          {
            id: 'tn-1-3',
            time: '14:30',
            endTime: '17:00',
            location: '台南市美術館二館',
            notes: '頂樓玻璃光影很好拍，館內冷氣較強可帶薄外套。',
          },
        ],
      },
      {
        id: 'tn-day-2',
        title: '安平樹屋・漁光島日落',
        items: [
          {
            id: 'tn-2-1',
            time: '09:00',
            endTime: '10:30',
            location: '文章牛肉湯安平總店',
            notes: '早上九點人潮較少，必點綜合湯配肉燥飯。',
          },
          {
            id: 'tn-2-2',
            time: '11:00',
            endTime: '13:30',
            location: '安平樹屋・德記洋行',
            notes: '榕樹氣根包覆老倉庫景觀非常壯觀，旁邊可買安平豆花休息。',
          },
          {
            id: 'tn-2-3',
            time: '16:45',
            endTime: '18:30',
            location: '漁光島月牙灣看夕陽',
            notes: '穿好脫的涼鞋方便踩沙，留意防蚊液。',
          },
        ],
      },
      {
        id: 'tn-day-3',
        title: '神農街晨光與伴手禮',
        items: [
          {
            id: 'tn-3-1',
            time: '09:30',
            endTime: '11:30',
            location: '神農街・赤崁樓',
            notes: '早上的老街安靜清幽，適合慢慢拍照買手工布包。',
          },
          {
            id: 'tn-3-2',
            time: '13:00',
            endTime: '15:00',
            location: '連得堂煎餅・歸還機車返程',
            notes: '煎餅每人限購兩包，注意高鐵發車時間。',
          },
        ],
      },
    ],
  },
];
