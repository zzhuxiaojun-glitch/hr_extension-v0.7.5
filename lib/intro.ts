/**
 * @file 院校一句话介绍字典
 * @description 内嵌的常见院校简介，用于 tooltip 即时显示，无需调 LLM。
 *              覆盖范围：中国 C9 + 985 + 知名 211，国外 QS Top 50 主力。
 *              查不到的院校未来可走 Agent API fallback。
 */

const INTROS: Record<string, string> = {
  // ─── 中国 C9 ───
  "清华大学": "中国顶尖理工科综合大学，工程、计算机、建筑等学科全球领先。",
  "北京大学": "中国最高学府之一，文理基础学科国内第一，人文社科底蕴深厚。",
  "复旦大学": "上海顶级综合大学，人文、社科、新闻、医学优势突出。",
  "上海交通大学": "工科强校，机械、船舶、电子、医学和金融工程闻名。",
  "浙江大学": "学科最齐全的综合性研究型大学，工科 + 农学 + 计算机均居国内前列。",
  "中国科学技术大学": "理工科精英大学，物理、数学、计算机本科生质量国内顶尖。",
  "南京大学": "理科基础学科底蕴深厚，物理、化学、天文学居国内前列。",
  "哈尔滨工业大学": "国防七子之一，航天、机械、材料、计算机为传统强项。",
  "西安交通大学": "工科强校，电气、动力、机械、管理为传统优势学科。",

  // ─── 中国其他 985 / 知名院校 ───
  "中国人民大学": "国内人文社科顶尖院校，经济、法学、新闻、统计为王牌。",
  "北京师范大学": "国内师范第一，教育学、心理学、地理学全国第一。",
  "武汉大学": "中部最强综合性大学，遥感、测绘、法学、计算机为优势。",
  "华中科技大学": "工科强校，机械、电气、光电、医学为强势学科。",
  "中山大学": "华南顶级综合大学，临床医学、岭南经济学国内领先。",
  "同济大学": "土木、建筑、城市规划国内第一，汽车工程也很强。",
  "南开大学": "数学、化学、经济学传统强项，国内文理综合名校。",
  "天津大学": "中国第一所现代大学，化工、建筑、机械等工科为强项。",
  "厦门大学": "经济学、会计学、海洋科学国内一流，校园风景中国最美。",
  "山东大学": "综合性研究型大学，数学、文史哲、临床医学为强项。",
  "东南大学": "电子、通信、建筑、土木国内顶尖，工科底蕴深厚。",
  "北京航空航天大学": "国防七子，航空航天、自动化、计算机为绝对强项。",
  "西北工业大学": "国防七子，三航（航空航天航海）特色鲜明。",
  "电子科技大学": "电子信息领域国内第一，通信、电子、芯片均强。",
  "北京理工大学": "国防七子，兵器、车辆、自动化为强项。",
  "东北大学": "材料、控制、机械、矿冶为传统强项。",
  "湖南大学": "建筑、土木、设计学国内前列，化学和电气工程强。",
  "重庆大学": "西南综合大学，机械、电气、土木、通信为优势。",
  "大连理工大学": "化工、力学、机械、土木为传统强项。",
  "吉林大学": "学科齐全的超大综合性大学，地质、汽车工程为强项。",
  "四川大学": "西南综合大学，临床医学、口腔医学、高分子材料为强项。",

  // ─── 国外 QS Top 50 主力 ───
  "Massachusetts Institute of Technology": "MIT，世界顶尖私立理工大学，工程与计算机科学全球第一。",
  "Stanford University": "硅谷心脏，计算机科学、商学、工程全球顶尖，创业氛围浓厚。",
  "Harvard University": "美国最古老大学，法学、医学、商学、人文学科全球第一。",
  "California Institute of Technology": "Caltech，规模小但精，物理、天文、工程顶尖，诺奖密度极高。",
  "University of Oxford": "英国最古老大学之一，文科、人文、医学、法学全球顶尖。",
  "University of Cambridge": "英国名校，自然科学、数学、工程、计算机全球领先。",
  "Imperial College London": "英国顶尖理工，工程、医学、商学优势突出。",
  "ETH Zurich": "苏黎世联邦理工，欧洲大陆理工第一，物理、化学、计算机强。",
  "University College London": "UCL，英国 G5 之一，医学、建筑、教育学领先。",
  "University of Chicago": "经济学、社会学、商学全球顶尖，芝加哥经济学派发源地。",
  "Princeton University": "美国常春藤，数学、物理、经济学、工程实力雄厚。",
  "Yale University": "美国常春藤，法学、人文、戏剧、政治学顶尖。",
  "Cornell University": "美国常春藤，工程、农学、酒店管理、计算机均强。",
  "Columbia University": "美国常春藤，新闻、商学、法学、医学享誉全球。",
  "University of Pennsylvania": "美国常春藤，沃顿商学院全球第一，法学、医学优势明显。",
  "Johns Hopkins University": "医学全美顶尖，公共卫生、生物医学工程领先。",
  "University of California, Berkeley": "UC Berkeley，加州顶级公立，工程、计算机、商学全球前列。",
  "University of California, Los Angeles": "UCLA，美西名校，电影、医学、商学、工程实力强。",
  "New York University": "纽约都会名校，金融、艺术、电影、商学顶尖。",
  "University of Michigan": "美国顶级公立，工程、商学、医学全球前列。",
  "University of Toronto": "加拿大第一，医学、工程、计算机、商学全球顶尖。",
  "University of British Columbia": "加拿大顶尖公立，林学、海洋、商学优势明显。",
  "McGill University": "加拿大老牌名校，医学、法学、人文学科全球前列。",
  "University of Tokyo": "日本第一国立大学，理工、医学、人文全方位顶尖。",
  "The University of Tokyo": "日本第一国立大学，理工、医学、人文全方位顶尖。",
  "Kyoto University": "日本第二国立大学，物理、化学诺奖辈出，自由学风著称。",
  "Tokyo Institute of Technology": "东工大，日本顶尖理工大学，工学、材料、计算机强。",
  "Osaka University": "大阪大学，日本顶级研究型大学，工学、医学、生命科学领先。",
  "Tohoku University": "东北大学，日本研究型名校，材料、机械、医学强。",
  "Nagoya University": "名古屋大学，理工科强，物理、化学诺奖辈出。",
  "Waseda University": "日本顶尖私立大学，政治、经济、商学、新闻为强项。",
  "Keio University": "庆应义塾，日本最古老私立大学，商学、法学、医学领先。",
  "National University of Singapore": "NUS，亚洲顶级，工程、商学、计算机、医学全球前列。",
  "Nanyang Technological University": "NTU，新加坡理工强校，材料、工程、商学领先。",
  "The University of Hong Kong": "香港大学，亚洲顶级，医学、商学、法学、社科强。",
  "The Hong Kong University of Science and Technology": "港科大，亚洲顶尖，工程、商学、计算机为强项。",
  "The Chinese University of Hong Kong": "港中文，综合性研究型大学，医学、商学、人文学科强。",
  "Seoul National University": "首尔大学，韩国第一国立大学，工科与医学领先。",
  "KAIST": "韩国科学技术院，韩国版 MIT，工程、计算机、电子顶尖。",
  "Australian National University": "ANU，澳洲顶级研究型大学，政治、人文、物理强。",
  "University of Melbourne": "墨尔本大学，澳洲顶级综合大学，医学、商学、教育学领先。",
  "University of Sydney": "悉尼大学，澳洲历史最悠久名校，医学、法学、商学强。",
  "Carnegie Mellon University": "CMU，计算机科学全球顶尖，戏剧、设计、机器人实力雄厚。",
  "Duke University": "美国顶级私立，医学、商学、公共政策、工程实力强。",
  "University of Washington": "美国顶级公立，计算机、医学、生物工程全球前列。",
  "Northwestern University": "美国名校，新闻、商学、医学、工程为强项。",
  "Brown University": "美国常春藤，开放式课程、计算机、人文学科特色鲜明。",
  "Dartmouth College": "美国常春藤，本科教育精致，经济、商学、医学强。",
};

/**
 * 院校名称别名映射（用于查不到精确名时回退）
 * 例如查 "MIT" → 映射到 "Massachusetts Institute of Technology"
 */
const ALIAS_MAP: Record<string, string> = {
  "MIT": "Massachusetts Institute of Technology",
  "Caltech": "California Institute of Technology",
  "UCB": "University of California, Berkeley",
  "Berkeley": "University of California, Berkeley",
  "UCLA": "University of California, Los Angeles",
  "UPenn": "University of Pennsylvania",
  "Wharton": "University of Pennsylvania",
  "JHU": "Johns Hopkins University",
  "UCL": "University College London",
  "ICL": "Imperial College London",
  "ETH": "ETH Zurich",
  "NUS": "National University of Singapore",
  "NTU": "Nanyang Technological University",
  "HKU": "The University of Hong Kong",
  "HKUST": "The Hong Kong University of Science and Technology",
  "CUHK": "The Chinese University of Hong Kong",
  "SNU": "Seoul National University",
  "ANU": "Australian National University",
  "CMU": "Carnegie Mellon University",
  "NYU": "New York University",
  "UToronto": "University of Toronto",
  "UBC": "University of British Columbia",
  "McGill": "McGill University",
  "U Tokyo": "The University of Tokyo",
  "Todai": "The University of Tokyo",
};

/**
 * 根据院校名（或别名）查找一句话介绍
 */
export function getUniversityIntro(name: string): string | null {
  // 直接查
  if (INTROS[name]) return INTROS[name];

  // 走别名映射
  const canonical = ALIAS_MAP[name];
  if (canonical && INTROS[canonical]) return INTROS[canonical];

  // 模糊匹配（不区分大小写、去除多余空格）
  const normalized = name.trim().toLowerCase();
  for (const key of Object.keys(INTROS)) {
    if (key.toLowerCase() === normalized) return INTROS[key];
  }

  return null;
}
