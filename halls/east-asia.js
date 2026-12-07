/* Hall: East Asia — the first OpenEarth geography hall.
 * Scope: the UN M49 "Eastern Asia" region (code 030). Every card is checkable: open its sources.
 * Facts checked against the cited pages on 2026-12-06. Rules: see hall.js; `node test.js` enforces them.
 */
(function (root) {
  var M49 = { title: 'UN M49 — Eastern Asia (030)', url: 'https://unstats.un.org/unsd/methodology/m49/' };
  function wp(title, page) { return { title: 'Wikipedia — ' + title, url: 'https://en.wikipedia.org/wiki/' + page }; }

  var HALL = {
    id: 'east-asia',
    updated: '2026-12-06',
    name: { en: 'East Asia', zh: '東亞' },
    // Map box: equirectangular, x squeezed by cos(36°) so East Asia keeps its shape.
    view: { lon0: 72, lon1: 150, lat0: 17, lat1: 55, latRef: 36 },
    mapAlt: { en: 'Map of East Asia: countries, seas and Mount Fajiu', zh: '東亞地圖：國家、海與發鳩山' },
    title: { en: 'East Asia — the first hall', zh: '東亞——第一館' },
    intro: {
      en: 'Where the countries are, the seas between them, and one myth that still lives on a real mountain. Every card is labelled Fact or Legend and names its sources, so you can check it yourself. Tap a card or a place on the map; the address bar keeps what you chose, so a link shows the same view.',
      zh: '國家在哪裏、它們之間的海，以及一個仍活在真實山上的神話。每張卡標明「事實」或「傳說」，並列出來源，可自行查證。點卡片或地圖上的地方；網址會記下所選，分享連結即見同一畫面。'
    },
    scope: {
      en: 'Region: the UN M49 list for Eastern Asia. Map: Natural Earth 1:110m (public domain), simplified shapes; borders are not drawn to legal precision, and grey land lies outside this hall.',
      zh: '範圍：聯合國 M49「東亞」名單。地圖：Natural Earth 1:110m（公有領域），形狀已簡化；邊界並非法律精度，灰色陸地不屬本館。'
    },
    cards: [
      // --- countries and regions -------------------------------------------------
      { id: 'china', kind: 'country', label: 'fact', iso: 'CHN', at: [116.40, 39.91], mapLabel: 'left',
        name: { en: 'China', zh: '中國' }, short: { en: 'Beijing', zh: '北京' },
        where: { en: 'Capital: Beijing', zh: '首都：北京' },
        body: { en: 'The largest country in this hall. Its coast runs south from the Bohai Sea, past the Yellow Sea and the East China Sea, to the South China Sea. On land it borders 14 countries; in this hall, Mongolia and North Korea.',
                zh: '本館最大的國家。海岸由渤海向南，經黃海、東海，直到南海。陸上與 14 國接壤；本館之內為蒙古及北韓。' },
        seas: ['bohai', 'yellow', 'east-china', 'south-china'],
        sources: [wp('China', 'China'), M49] },
      { id: 'mongolia', kind: 'country', label: 'fact', iso: 'MNG', at: [106.92, 47.92],
        name: { en: 'Mongolia', zh: '蒙古' }, short: { en: 'Ulaanbaatar', zh: '烏蘭巴托' },
        where: { en: 'Capital: Ulaanbaatar', zh: '首都：烏蘭巴托' },
        body: { en: 'Landlocked between China to the south and Russia to the north: no coast at all. UN M49 lists it as a landlocked developing country.',
                zh: '夾在南面的中國與北面的俄羅斯之間，完全沒有海岸。聯合國 M49 將其列為內陸發展中國家。' },
        sources: [wp('Mongolia', 'Mongolia'), M49] },
      { id: 'north-korea', kind: 'country', label: 'fact', iso: 'PRK', at: [125.75, 39.02],
        name: { en: 'North Korea (DPRK)', zh: '北韓（朝鮮民主主義人民共和國）' }, short: { en: 'Pyongyang', zh: '平壤' },
        where: { en: 'Capital: Pyongyang', zh: '首都：平壤' },
        body: { en: 'The northern half of the Korean Peninsula. Coasts on the Yellow Sea to the west and the Sea of Japan (East Sea) to the east; land borders with China, Russia and South Korea.',
                zh: '朝鮮半島北半部。西臨黃海，東臨日本海（東海）；陸上與中國、俄羅斯及南韓接壤。' },
        seas: ['yellow', 'sea-of-japan'],
        sources: [wp('North Korea', 'North_Korea'), M49] },
      { id: 'south-korea', kind: 'country', label: 'fact', iso: 'KOR', at: [126.99, 37.56],
        name: { en: 'South Korea (Republic of Korea)', zh: '南韓（大韓民國）' }, short: { en: 'Seoul', zh: '首爾' },
        where: { en: 'Capital: Seoul', zh: '首都：首爾' },
        body: { en: 'The southern half of the Korean Peninsula, with sea on three sides: the Yellow Sea to the west, the Sea of Japan (East Sea) to the east, and the Korea Strait to the south, facing Japan. Its only land border is with North Korea.',
                zh: '朝鮮半島南半部，三面環海：西為黃海，東為日本海（東海），南為朝鮮海峽，對面即日本。唯一陸上鄰國為北韓。' },
        seas: ['yellow', 'sea-of-japan'],
        sources: [wp('South Korea', 'South_Korea'), wp('Korea Strait', 'Korea_Strait'), M49] },
      { id: 'japan', kind: 'country', label: 'fact', iso: 'JPN', at: [139.69, 35.69],
        name: { en: 'Japan', zh: '日本' }, short: { en: 'Tokyo', zh: '東京' },
        where: { en: 'Capital: Tokyo', zh: '首都：東京' },
        body: { en: 'An island country: four main islands (Hokkaido, Honshu, Shikoku, Kyushu) plus the long Ryukyu chain. The Sea of Japan lies to the west, the Pacific to the east, the Sea of Okhotsk off Hokkaido, and the East China Sea and the Philippine Sea to the south.',
                zh: '島國：四個主要島嶼（北海道、本州、四國、九州），加上綿長的琉球群島。西為日本海，東為太平洋，北海道外為鄂霍次克海，南為東海與菲律賓海。' },
        seas: ['sea-of-japan', 'okhotsk', 'east-china', 'philippine'],
        sources: [wp('Japan', 'Japan'), M49] },
      { id: 'hong-kong', kind: 'country', label: 'fact', iso: 'HKG', at: [114.17, 22.30],
        name: { en: 'Hong Kong SAR', zh: '香港特別行政區' }, short: { en: 'Hong Kong', zh: '香港' },
        where: { en: 'Special Administrative Region of China', zh: '中國的特別行政區' },
        body: { en: 'On the east side of the Pearl River estuary, facing the South China Sea. UN M49 lists it as its own area within Eastern Asia.',
                zh: '位於珠江口東岸，面向南海。聯合國 M49 將其列為東亞之內的獨立地區。' },
        seas: ['south-china'],
        sources: [wp('Hong Kong', 'Hong_Kong'), M49] },
      { id: 'macao', kind: 'country', label: 'fact', iso: 'MAC', at: [113.54, 22.19], mapLabel: 'left',
        name: { en: 'Macao SAR', zh: '澳門特別行政區' }, short: { en: 'Macao', zh: '澳門' },
        where: { en: 'Special Administrative Region of China', zh: '中國的特別行政區' },
        body: { en: 'On the west side of the Pearl River estuary, across the water from Hong Kong, on the South China Sea. UN M49 lists it as its own area within Eastern Asia.',
                zh: '位於珠江口西岸，與香港隔水相望，面向南海。聯合國 M49 將其列為東亞之內的獨立地區。' },
        seas: ['south-china'],
        sources: [wp('Macau', 'Macau'), M49] },

      // --- seas ---------------------------------------------------------------------
      { id: 'bohai', kind: 'sea', label: 'fact', at: [120.3, 39.6],
        name: { en: 'Bohai Sea', zh: '渤海' },
        where: { en: 'Innermost arm of the Yellow Sea', zh: '黃海最內側的海灣' },
        body: { en: 'Joined to the Yellow Sea by the Bohai Strait. About 77,000 km², with a mean depth of only about 18 m. Its whole shore is Chinese.',
                zh: '經渤海海峽與黃海相連。面積約 77,000 平方公里，平均水深僅約 18 米。沿岸全屬中國。' },
        sources: [wp('Bohai Sea', 'Bohai_Sea')] },
      { id: 'yellow', kind: 'sea', label: 'fact', at: [123.6, 35.6],
        name: { en: 'Yellow Sea', zh: '黃海' },
        where: { en: 'Between mainland China and the Korean Peninsula', zh: '中國大陸與朝鮮半島之間' },
        body: { en: 'A marginal sea of the western Pacific, often treated as the north-western part of the East China Sea. China, North Korea and South Korea all have coasts on it.',
                zh: '西太平洋的邊緣海，常被視為東海的西北部分。中國、北韓、南韓均有海岸臨之。' },
        sources: [wp('Yellow Sea', 'Yellow_Sea')] },
      { id: 'east-china', kind: 'sea', label: 'fact', at: [125.6, 29.4],
        name: { en: 'East China Sea', zh: '東海' },
        where: { en: 'Off the coast of East China, west of the Ryukyu Islands', zh: '華東沿海以外，琉球群島以西' },
        body: { en: 'A marginal sea of the western Pacific. In Chinese it is simply 東海, "the East Sea": the same words as the Eastern Sea that Jingwei drowned in. The ancient name need not match today\'s mapped limits.',
                zh: '西太平洋的邊緣海。中文就叫「東海」，與精衛溺水的東海同名；不過古書的東海未必等同今日地圖所劃的範圍。' },
        links: ['jingwei'],
        sources: [wp('East China Sea', 'East_China_Sea')] },
      { id: 'south-china', kind: 'sea', label: 'fact', at: [115.2, 18.6],
        name: { en: 'South China Sea', zh: '南海' },
        where: { en: 'South of China, west of Taiwan and the Philippines', zh: '中國以南，台灣與菲律賓以西' },
        body: { en: 'About 3.5 million km², bounded to the north by South China, to the east by Taiwan and the Philippines, to the west by the Indochinese Peninsula. Hong Kong and Macao sit on its northern shore.',
                zh: '面積約 350 萬平方公里，北接華南，東至台灣與菲律賓，西臨中南半島。香港與澳門位於其北岸。' },
        sources: [wp('South China Sea', 'South_China_Sea')] },
      { id: 'sea-of-japan', kind: 'sea', label: 'fact', at: [134.8, 40.2],
        name: { en: 'Sea of Japan (East Sea)', zh: '日本海（東海）' }, short: { en: 'Sea of Japan', zh: '日本海' },
        where: { en: 'Between Japan, the Korean Peninsula and the Russian Far East', zh: '日本、朝鮮半島與俄羅斯遠東之間' },
        body: { en: 'Enclosed by the Japanese islands, Sakhalin, the Korean Peninsula and the Russian mainland, so enclosed that it has almost no tides. Korea calls it the East Sea (동해); the name is disputed, so both are given here.',
                zh: '被日本列島、庫頁島、朝鮮半島與俄羅斯大陸包圍，封閉得幾乎沒有潮汐。韓國稱之為「東海」（동해）；名稱有爭議，故兩者並列。' },
        sources: [wp('Sea of Japan', 'Sea_of_Japan')] },
      { id: 'okhotsk', kind: 'sea', label: 'fact', at: [145.5, 51.5],
        name: { en: 'Sea of Okhotsk', zh: '鄂霍次克海' },
        where: { en: 'North of Hokkaido', zh: '北海道以北' },
        body: { en: 'Bounded by Kamchatka, the Kuril Islands, Hokkaido, Sakhalin and the Siberian coast. It takes its name from the port of Okhotsk.',
                zh: '由堪察加半島、千島群島、北海道、庫頁島及西伯利亞海岸圍成，以鄂霍次克港命名。' },
        sources: [wp('Sea of Okhotsk', 'Sea_of_Okhotsk')] },
      { id: 'philippine', kind: 'sea', label: 'fact', at: [136.5, 23.0],
        name: { en: 'Philippine Sea', zh: '菲律賓海' },
        where: { en: 'East of Taiwan and the Philippines, south of Japan', zh: '台灣與菲律賓以東，日本以南' },
        body: { en: 'The largest sea in the world, about 5 million km². Its western edge is the island chain of the Ryukyus and Taiwan.',
                zh: '世界最大的海，面積約 500 萬平方公里。西緣為琉球群島與台灣一線的島鏈。' },
        sources: [wp('Philippine Sea', 'Philippine_Sea')] },

      // --- a myth that still lives here ---------------------------------------------
      { id: 'jingwei', kind: 'myth', label: 'legend',
        name: { en: 'Jingwei fills the sea', zh: '精衛填海' },
        where: { en: 'Classic of Mountains and Seas, Northern Mountains (third list)', zh: '《山海經·北山經》（北次三經）' },
        body: { en: '"Two hundred li further north is Mount Fajiu, thick with Chinese mulberry. A bird lives there, shaped like a crow, with a patterned head, a white beak and red feet. It is called Jingwei, and its cry calls its own name. She was the youngest daughter of the Flame Emperor, named Nüwa. Nüwa went swimming in the Eastern Sea, drowned and never came back, and so became Jingwei, forever carrying twigs and stones from the Western Hills to fill the Eastern Sea. The Zhang River rises here and flows east into the Yellow River."',
                zh: '「又北二百里，曰發鳩之山，其上多柘木。有鳥焉，其狀如烏，文首、白喙、赤足，名曰精衛，其鳴自詨。是炎帝之少女，名曰女娃，女娃遊于東海，溺而不返，故為精衛，常銜西山之木石，以堙于東海。漳水出焉，東流注于河。」' },
        links: ['fajiu', 'east-china'],
        sources: [{ title: 'Chinese Text Project — 山海經·北山經', url: 'https://ctext.org/shan-hai-jing/bei-shan-jing/zh' }, wp('Jingwei', 'Jingwei')] },
      { id: 'fajiu', kind: 'place', label: 'fact', at: [112.70, 36.12], approx: true, mapLabel: 'left',
        name: { en: 'Mount Fajiu', zh: '發鳩山' }, short: { en: 'Mt Fajiu', zh: '發鳩山' },
        where: { en: 'Zhangzi County, Changzhi, Shanxi, China', zh: '中國山西省長治市長子縣' },
        body: { en: 'A real mountain, 1,639 m high, about 16 km west of the Zhangzi county town. The classic says "the Zhang River rises here", and it still does: the southern source of the Zhuozhang River, a headwater of the Zhang, is on Mount Fajiu. Zhangzi keeps the Jingwei story as its own.',
                zh: '真實存在的山，海拔 1,639 米，位於長子縣城以西約 16 公里。古書說「漳水出焉」，至今仍然如此：漳河上游濁漳河的南源，正發源於發鳩山。長子縣至今仍以精衛填海為本地故事。' },
        links: ['jingwei'],
        sources: [
          { title: '維基百科 — 長子縣', url: 'https://zh.wikipedia.org/wiki/%E9%95%BF%E5%AD%90%E5%8E%BF' },
          { title: '維基百科 — 漳河（衛河）', url: 'https://zh.wikipedia.org/wiki/%E6%BC%B3%E6%B2%B3_(%E5%8D%AB%E6%B2%B3)' },
          wp('Zhangzi County', 'Zhangzi_County')
        ] }
    ]
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = HALL;
  else { root.OpenEarthHalls = root.OpenEarthHalls || {}; root.OpenEarthHalls['east-asia'] = HALL; }
})(this);
