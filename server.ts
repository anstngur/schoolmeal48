import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Gemini SDK securely
const apiKey = process.env.GEMINI_API_KEY;
let ai: GoogleGenAI | null = null;

if (apiKey && apiKey !== "MY_GEMINI_API_KEY") {
  ai = new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
} else {
  console.warn("⚠️ GEMINI_API_KEY is not configured or has default placeholder value. AI comments will fallback to local responses.");
}

// 1. NEIS API: Search school
app.get("/api/search-school", async (req, res) => {
  const { keyword } = req.query;
  if (!keyword || typeof keyword !== "string") {
    return res.status(400).json({ error: "검색어를 입력해주세요." });
  }

  try {
    const url = `https://open.neis.go.kr/hub/schoolInfo?Type=json&pIndex=1&pSize=50&SCHUL_NM=${encodeURIComponent(keyword)}`;
    const response = await fetch(url);
    const data = await response.json();

    if (data.schoolInfo) {
      const schools = data.schoolInfo[1].row.map((school: any) => ({
        schoolName: school.SCHUL_NM,
        schoolCode: school.SD_SCHUL_CODE,
        officeCode: school.ATPT_OFCDC_SC_CODE,
        officeName: school.ATPT_OFCDC_SC_NM,
        address: school.ORG_RDNMA || school.ORG_LNM,
        schoolLevel: school.SCHUL_KND_SC_NM, // 초등학교, 중학교, 고등학교 등
      }));
      res.json({ schools });
    } else {
      res.json({ schools: [], message: "검색 결과가 없습니다." });
    }
  } catch (error: any) {
    console.error("NEIS School API Error:", error);
    res.status(500).json({ error: "학교 목록을 불러오는 중 오류가 발생했습니다." });
  }
});

// Helper to clean meal menu text
function cleanMealMenu(rawMenu: string): string[] {
  if (!rawMenu) return [];
  // 1. <br/> or \n to array
  // 2. Remove Allergy numbers like 1.2.3.4. or (5.6.)
  // 3. Trim spacing
  return rawMenu
    .split(/<br\s*\/?>|\n/i)
    .map(item => {
      // Remove trailing brackets or allergy numbers
      // e.g. "찰보리밥5." -> "찰보리밥", "마라탕1.2.5.6.10." -> "마라탕"
      let cleaned = item.replace(/[0-9]+\./g, ""); // Remove trailing numbers with dots
      cleaned = cleaned.replace(/\([0-9\.]+\)/g, ""); // Remove any parenthesis containing numbers and dots
      cleaned = cleaned.replace(/[*&_+#]/g, ""); // Remove special characters if any
      return cleaned.trim();
    })
    .filter(item => item.length > 0);
}

// 2. NEIS API: Get meals
app.get("/api/meals", async (req, res) => {
  const { officeCode, schoolCode, date } = req.query;

  if (!officeCode || !schoolCode || !date || typeof officeCode !== "string" || typeof schoolCode !== "string" || typeof date !== "string") {
    return res.status(400).json({ error: "필수 파라미터가 누락되었습니다. (officeCode, schoolCode, date)" });
  }

  try {
    const url = `https://open.neis.go.kr/hub/mealServiceDietInfo?Type=json&pIndex=1&pSize=100&ATPT_OFCDC_SC_CODE=${officeCode}&SD_SCHUL_CODE=${schoolCode}&MLSV_YMD=${date}`;
    const response = await fetch(url);
    const data = await response.json();

    if (data.mealServiceDietInfo) {
      const mealRows = data.mealServiceDietInfo[1].row;
      const meals = mealRows.map((meal: any) => {
        const rawMenu = meal.DDISH_NM;
        const cleanedMenu = cleanMealMenu(rawMenu);
        return {
          mealType: meal.MMEAL_SC_NM, // 조식, 중식, 석식
          mealCode: meal.MMEAL_SC_CODE,
          menu: cleanedMenu,
          calories: meal.CAL_INFO,
          nutrition: meal.NTR_INFO ? meal.NTR_INFO.split("<br/>").filter((s: string) => s) : [],
        };
      });
      res.json({ meals });
    } else {
      res.json({ meals: [], message: "해당 날짜에 급식 정보가 없습니다." });
    }
  } catch (error) {
    console.error("NEIS Meal API Error:", error);
    res.status(500).json({ error: "급식 정보를 불러오는 중 오류가 발생했습니다." });
  }
});

// 3. Gemini API: Generate funny/sensible meal review
app.post("/api/gemini-comment", async (req, res) => {
  const { schoolName, date, menu, mealType } = req.body;

  if (!menu || !Array.isArray(menu) || menu.length === 0) {
    return res.status(400).json({ error: "급식 메뉴가 비어있습니다." });
  }

  const menuString = menu.join(", ");
  const formattedDate = `${date.substring(0, 4)}년 ${date.substring(4, 6)}월 ${date.substring(6, 8)}일`;

  // Fallback if no Gemini API Key is configured
  if (!ai) {
    // Generate a humorous mock comment locally based on menus
    const fallbackReviews = [
      `오늘 ${schoolName}의 ${mealType}은 무려 ${menu[0]} 조합이라니! 영양사 선생님 절 받으세요. 🙇‍♂️`,
      `라인업을 보니 오늘은 급식실 웨이팅 30분 각입니다. 특히 ${menu.find(m => m.includes("고기") || m.includes("치킨") || m.includes("가스") || m.includes("탕")) || menu[0]}은 못 참죠!`,
      `${menuString}이라니, 오늘 오후 수업 졸음은 확정입니다. 맛있게 먹고 든든하게 힘냅시다! 🔥`,
      `메뉴가 아주 알차네요. 특히 ${menu[Math.floor(Math.random() * menu.length)]} 한 입이면 피로가 사르르 녹아내릴 것 같아요! ✨`,
    ];
    const comment = fallbackReviews[Math.floor(Math.random() * fallbackReviews.length)];
    return res.json({ comment, isFallback: true });
  }

  try {
    const prompt = `너는 전국 초·중·고등학교 학생들에게 친근하고 아주 유머러스하게 소통하는 '급식 전문 한줄평 요정'이자 '급식 소믈리에'야. 
학생들에게 오늘의 급식을 재미있게 요약해주고, 입맛을 확 돋우거나 격하게 공감할 수 있는 '재치 넘치는 드립 한줄평'을 작성해줘.

[급식 정보]
- 학교명: ${schoolName}
- 날짜: ${formattedDate}
- 급식 종류: ${mealType}
- 오늘자 메뉴: ${menuString}

[작성 가이드라인]
1. 학생의 시선에서 "오늘 급식 미쳤다!" 소리가 절로 나오게 친근하고 트렌디한 어투로 써줘.
2. 메뉴 중 가장 매력적이고 맛있는 핵심 메뉴(고기, 스파게티, 찌개, 디저트 등)를 콕 짚어서 극찬하거나 재밌는 비유를 곁들여줘.
3. 너무 딱딱하거나 교장 선생님 훈화 말씀 같은 문장은 절대 금지! 10대 학생들이 쓰는 센스 있는 유행어, 드립, 공감형 멘트를 살짝 섞어주면 매우 좋아 (예: 폼 미쳤다, 맛도리, 웨이팅 각, 극락, 이모지 적극 활용).
4. 문장은 딱 1~2문장으로 아주 명쾌하게 끊어서 눈에 쏙 들어오게 해줘.
5. 마크다운이나 따옴표 등 꾸밈 기호 없이 오직 순수 텍스트 한줄평만 바로 답변해줘.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        temperature: 0.85,
        systemInstruction: "You are a witty, trendy school lunch expert who writes extremely funny, engaging 1-2 sentence comments for students.",
      },
    });

    const comment = response.text ? response.text.trim() : "급식이 너무 완벽해서 할 말을 잃었습니다! 🤤";
    res.json({ comment });
  } catch (error: any) {
    console.error("Gemini API Error:", error);
    res.status(500).json({ error: "한줄평을 생성하는 중 오류가 발생했습니다." });
  }
});

// Setup dev and production routes
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
  });
}

startServer();
