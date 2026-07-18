import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Search,
  Calendar,
  Flame,
  Sparkles,
  RefreshCw,
  Check,
  Copy,
  School,
  Utensils,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  X,
  Smile,
  Heart,
  Share2,
  Info
} from "lucide-react";

// Types
interface SchoolInfo {
  schoolName: string;
  schoolCode: string;
  officeCode: string;
  officeName: string;
  address: string;
  schoolLevel: string;
}

interface Meal {
  mealType: string;
  mealCode: string;
  menu: string[];
  calories: string;
  nutrition: string[];
}

export default function App() {
  // Saved School State
  const [savedSchool, setSavedSchool] = useState<SchoolInfo | null>(() => {
    const saved = localStorage.getItem("selectedSchool");
    return saved ? JSON.parse(saved) : null;
  });

  // UI States
  const [searchKeyword, setSearchKeyword] = useState("");
  const [searchedSchools, setSearchedSchools] = useState<SchoolInfo[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSearchModal, setShowSearchModal] = useState(false);

  // Date State (Defaults to today 2026-07-17)
  const [selectedDate, setSelectedDate] = useState(() => {
    return "2026-07-17";
  });

  // Meals State
  const [meals, setMeals] = useState<Meal[]>([]);
  const [isLoadingMeals, setIsLoadingMeals] = useState(false);
  const [mealsError, setMealsError] = useState("");

  // Gemini Comments State (mealType -> comment string)
  const [aiComments, setAiComments] = useState<Record<string, string>>({});
  const [loadingComments, setLoadingComments] = useState<Record<string, boolean>>({});
  const [commentFallback, setCommentFallback] = useState<Record<string, boolean>>({});

  // Share Notification Modal
  const [showShareToast, setShowShareToast] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  // Fun loading texts for Gemini
  const [loadingTextIndex, setLoadingTextIndex] = useState(0);
  const loadingTexts = [
    "급식 요정이 숟가락 챙기는 중...",
    "메뉴판 정독하고 맛 조합 계산 중...",
    "기가 막힌 급식 드립 짜내는 중...",
    "칼로리 정보 보고 깜짝 놀라는 중...",
    "영양사 선생님께 마음속으로 절 올리는 중...",
  ];

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (Object.values(loadingComments).some(v => v)) {
      interval = setInterval(() => {
        setLoadingTextIndex(prev => (prev + 1) % loadingTexts.length);
      }, 2000);
    }
    return () => clearInterval(interval);
  }, [loadingComments]);

  // Fetch meals when school or date changes
  useEffect(() => {
    if (savedSchool) {
      fetchMeals(savedSchool, selectedDate);
    }
  }, [savedSchool, selectedDate]);

  const fetchMeals = async (school: SchoolInfo, dateStr: string) => {
    setIsLoadingMeals(true);
    setMealsError("");
    setMeals([]);
    setAiComments({}); // Clear previous comments

    // Format date from YYYY-MM-DD to YYYYMMDD
    const formattedDate = dateStr.replace(/-/g, "");

    try {
      const res = await fetch(
        `/api/meals?officeCode=${school.officeCode}&schoolCode=${school.schoolCode}&date=${formattedDate}`
      );
      if (!res.ok) throw new Error("급식 데이터를 가져오는데 실패했습니다.");
      const data = await res.json();

      if (data.meals && data.meals.length > 0) {
        setMeals(data.meals);
      } else {
        setMeals([]);
      }
    } catch (err: any) {
      console.error(err);
      setMealsError("급식 정보를 불러오는 중 문제가 발생했습니다. 다시 시도해 주세요.");
    } finally {
      setIsLoadingMeals(false);
    }
  };

  const searchSchools = async () => {
    if (!searchKeyword.trim()) return;
    setIsSearching(true);
    try {
      const res = await fetch(`/api/search-school?keyword=${encodeURIComponent(searchKeyword)}`);
      const data = await res.json();
      if (data.schools) {
        setSearchedSchools(data.schools);
      } else {
        setSearchedSchools([]);
      }
    } catch (error) {
      console.error(error);
      setSearchedSchools([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectSchool = (school: SchoolInfo) => {
    setSavedSchool(school);
    localStorage.setItem("selectedSchool", JSON.stringify(school));
    setShowSearchModal(false);
    setSearchedSchools([]);
    setSearchKeyword("");
  };

  const handleGenerateAiComment = async (meal: Meal) => {
    const mealType = meal.mealType;
    setLoadingComments(prev => ({ ...prev, [mealType]: true }));

    const formattedDate = selectedDate.replace(/-/g, "");

    try {
      const res = await fetch("/api/gemini-comment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          schoolName: savedSchool?.schoolName,
          date: formattedDate,
          menu: meal.menu,
          mealType: meal.mealType,
        }),
      });

      if (!res.ok) throw new Error("한줄평 생성 실패");
      const data = await res.json();

      setAiComments(prev => ({ ...prev, [mealType]: data.comment }));
      if (data.isFallback) {
        setCommentFallback(prev => ({ ...prev, [mealType]: true }));
      }
    } catch (err) {
      console.error(err);
      setAiComments(prev => ({
        ...prev,
        [mealType]: "급식 요정이 숟가락을 떨어뜨렸어요! 다시 한 번 시도해 주세요. 🥲",
      }));
    } finally {
      setLoadingComments(prev => ({ ...prev, [mealType]: false }));
    }
  };

  // Date Navigation Helpers
  const shiftDate = (days: number) => {
    const current = new Date(selectedDate);
    current.setDate(current.getDate() + days);
    const yyyy = current.getFullYear();
    const mm = String(current.getMonth() + 1).padStart(2, "0");
    const dd = String(current.getDate()).padStart(2, "0");
    setSelectedDate(`${yyyy}-${mm}-${dd}`);
  };

  const setDateToToday = () => {
    setSelectedDate("2026-07-17"); // System date reference
  };

  const copyToClipboard = (text: string, mealType: string) => {
    navigator.clipboard.writeText(text);
    setToastMessage(`[${mealType}] 급식 한줄평이 클립보드에 복사되었습니다! ✨`);
    setShowShareToast(true);
    setTimeout(() => setShowShareToast(false), 2500);
  };

  const formattedDisplayDate = () => {
    const days = ["일", "월", "화", "수", "목", "금", "토"];
    const d = new Date(selectedDate);
    const year = d.getFullYear();
    const month = d.getMonth() + 1;
    const date = d.getDate();
    const day = days[d.getDay()];
    return `${year}년 ${month}월 ${date}일 (${day}요일)`;
  };

  return (
    <div id="app-root" className="min-h-screen bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 text-white font-sans pb-16 selection:bg-indigo-300/40 relative overflow-x-hidden">
      {/* Decorative Orbs */}
      <div className="absolute top-[-10%] left-[-10%] w-[40vw] h-[40vw] rounded-full bg-indigo-400/20 blur-[100px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50vw] h-[50vw] rounded-full bg-pink-400/20 blur-[120px] pointer-events-none" />

      {/* Top Header */}
      <header id="app-header" className="sticky top-0 z-30 bg-white/10 backdrop-blur-xl border-b border-white/20 px-4 py-3.5 shadow-lg">
        <div className="max-w-xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="bg-white/20 text-white p-2.5 rounded-2xl border border-white/30 shadow-md">
              <Utensils className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-extrabold text-lg text-white tracking-tight flex items-center gap-2">
                Nice Meal AI
                <span className="text-[10px] bg-white/30 text-white px-2 py-0.5 rounded-full font-bold border border-white/20 shadow-xs">
                  Gemini v3.5
                </span>
              </h1>
              <p className="text-[10px] text-white/70">오늘의 급식과 AI 한줄평</p>
            </div>
          </div>

          {savedSchool && (
            <button
              onClick={() => setShowSearchModal(true)}
              className="text-xs font-bold text-white bg-white/20 hover:bg-white/35 transition-all px-3 py-2 rounded-xl border border-white/30 flex items-center gap-1.5 shadow-sm active:scale-95"
            >
              <School className="w-3.5 h-3.5" />
              학교 변경
            </button>
          )}
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4 mt-6 relative z-10">
        {/* Onboarding Screen (No School Selected) */}
        {!savedSchool ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white/15 backdrop-blur-xl rounded-[40px] p-8 border border-white/30 shadow-2xl text-center space-y-8 mt-8"
          >
            <div className="relative inline-block">
              <div className="absolute -inset-2 bg-gradient-to-tr from-indigo-500 to-pink-500 rounded-full blur-md opacity-50 animate-pulse"></div>
              <div className="relative bg-white/20 text-white p-6 rounded-full inline-block border border-white/30 shadow-lg">
                <Utensils className="w-14 h-14" />
              </div>
              <div className="absolute top-0 right-0 bg-white/80 text-indigo-600 p-2 rounded-full shadow-lg animate-bounce">
                <Sparkles className="w-4 h-4" />
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-3xl font-black text-white tracking-tight leading-tight">
                오늘 우리 학교<br />급식 메뉴는 어떨까?
              </h2>
              <p className="text-sm text-white/80 leading-relaxed max-w-sm mx-auto">
                전국 초·중·고등학교 급식 정보를 간편하게 조회하고, Gemini AI가 전해주는 센스 가득한 한줄평을 확인해 보세요!
              </p>
            </div>

            {/* School Search Box */}
            <div className="space-y-4 pt-2">
              <div className="relative flex items-center">
                <Search className="absolute left-4.5 text-white/60 w-5 h-5" />
                <input
                  type="text"
                  placeholder="예: 서울고등학교, 제주중"
                  value={searchKeyword}
                  onChange={(e) => setSearchKeyword(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && searchSchools()}
                  className="w-full pl-12 pr-24 py-4 rounded-2xl bg-white/10 border border-white/20 focus:border-white/50 focus:ring-4 focus:ring-white/10 outline-none transition-all text-base placeholder:text-white/50 text-white"
                />
                <button
                  onClick={searchSchools}
                  disabled={isSearching}
                  className="absolute right-2 px-5 py-2.5 bg-white text-indigo-700 hover:bg-white/90 font-bold text-sm rounded-xl transition-all shadow-md flex items-center gap-1 active:scale-95"
                >
                  {isSearching ? <RefreshCw className="w-4 h-4 animate-spin" /> : "검색"}
                </button>
              </div>

              {/* School Search Result */}
              {isSearching && (
                <p className="text-xs text-white/70 animate-pulse">학교 정보를 신나게 찾아보고 있어요...</p>
              )}

              {searchedSchools.length > 0 && (
                <div className="max-h-60 overflow-y-auto border border-white/20 rounded-2xl divide-y divide-white/10 bg-white/10 backdrop-blur-lg shadow-inner text-left">
                  {searchedSchools.map((school) => (
                    <button
                      key={school.schoolCode}
                      onClick={() => handleSelectSchool(school)}
                      className="w-full px-5 py-4 hover:bg-white/20 transition-all text-left flex items-start gap-3.5 group"
                    >
                      <School className="w-5 h-5 text-indigo-200 shrink-0 mt-0.5 group-hover:scale-110 transition-transform" />
                      <div>
                        <div className="font-bold text-white text-sm flex items-center gap-1.5 flex-wrap">
                          {school.schoolName}
                          <span className="text-[10px] bg-white/20 text-white px-2 py-0.5 rounded font-semibold border border-white/10 shrink-0">
                            {school.schoolLevel}
                          </span>
                        </div>
                        <div className="text-xs text-white/70 mt-1">{school.address}</div>
                        <div className="text-[10px] text-white/50 mt-0.5">{school.officeName}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {searchedSchools.length === 0 && searchKeyword && !isSearching && (
                <div className="p-6 bg-white/5 rounded-2xl border border-white/10 text-white/60 text-xs text-center">
                  검색 결과가 없습니다. 학교명을 정확하게 입력해 주세요.<br />
                  <span className="text-[10px] text-white/40">(예: 서울초 X, 서울초등학교 O)</span>
                </div>
              )}
            </div>

            {/* Quick Tips */}
            <div className="bg-white/10 rounded-2xl p-5 text-left border border-white/20">
              <h4 className="text-xs font-bold text-white flex items-center gap-1.5 mb-2">
                <HelpCircle className="w-4 h-4 text-pink-300" />
                알아두면 맛있는 팁!
              </h4>
              <ul className="text-xs text-white/80 space-y-1.5 list-disc list-inside">
                <li>학교를 최초 한 번 설정하면 기기에 자동으로 보관해요.</li>
                <li>식단을 불러온 후 반짝이는 <span className="font-bold text-yellow-300">AI 한줄평</span> 버튼을 누르면 끝!</li>
                <li>재치 가득한 한줄평을 클릭해서 단톡방에 자랑할 수도 있답니다.</li>
              </ul>
            </div>
          </motion.div>
        ) : (
          /* Main Dashboard */
          <div className="space-y-6">
            {/* School Banner Card */}
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white/15 backdrop-blur-xl rounded-3xl p-5 border border-white/20 shadow-xl flex items-center justify-between"
            >
              <div className="flex items-center space-x-3.5">
                <div className="bg-white/20 text-white p-3 rounded-2xl border border-white/20">
                  <School className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-black text-white text-lg tracking-tight">{savedSchool.schoolName}</h3>
                  <p className="text-xs text-white/75 flex items-center gap-1.5 mt-1">
                    <span>{savedSchool.officeName}</span>
                    <span className="text-white/20">|</span>
                    <span>{savedSchool.schoolLevel}</span>
                  </p>
                </div>
              </div>
            </motion.div>

            {/* Date Navigator Card */}
            <div className="bg-white/15 backdrop-blur-xl rounded-[32px] p-6 border border-white/25 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <button
                  onClick={() => shiftDate(-1)}
                  className="p-2.5 bg-white/10 hover:bg-white/20 rounded-xl transition-all border border-white/10 active:scale-95"
                  aria-label="이전날"
                >
                  <ChevronLeft className="w-5 h-5 text-white" />
                </button>

                <div className="text-center">
                  <div className="text-xs font-bold text-indigo-200 mb-1 uppercase tracking-wider">Nice Menu Date</div>
                  <div className="text-lg font-black text-white tracking-tight font-display">
                    {formattedDisplayDate()}
                  </div>
                </div>

                <button
                  onClick={() => shiftDate(1)}
                  className="p-2.5 bg-white/10 hover:bg-white/20 rounded-xl transition-all border border-white/10 active:scale-95"
                  aria-label="다음날"
                >
                  <ChevronRight className="w-5 h-5 text-white" />
                </button>
              </div>

              <div className="grid grid-cols-4 gap-2.5 pt-1">
                <button
                  onClick={() => shiftDate(-1)}
                  className="text-xs py-2.5 bg-white/5 hover:bg-white/15 font-semibold rounded-xl text-white border border-white/15 transition-all active:scale-95"
                >
                  어제
                </button>
                <button
                  onClick={setDateToToday}
                  className="text-xs py-2.5 bg-white text-indigo-700 hover:bg-white/95 font-black rounded-xl shadow-md transition-all col-span-2 flex items-center justify-center gap-1.5 active:scale-95"
                >
                  <Calendar className="w-4 h-4" />
                  오늘 급식보기
                </button>
                <button
                  onClick={() => shiftDate(1)}
                  className="text-xs py-2.5 bg-white/5 hover:bg-white/15 font-semibold rounded-xl text-white border border-white/15 transition-all active:scale-95"
                >
                  내일
                </button>
              </div>

              <div className="flex items-center space-x-3 pt-3 border-t border-white/10">
                <span className="text-xs font-semibold text-white/60 shrink-0 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  달력 직접 지정:
                </span>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                  className="w-full text-xs font-bold text-white bg-white/10 border border-white/20 rounded-xl p-2 focus:border-white/50 outline-none transition-all color-scheme-dark"
                />
              </div>
            </div>

            {/* Meals Container */}
            <div className="space-y-4">
              <h3 className="font-extrabold text-white text-lg flex items-center gap-2 pl-1">
                <Utensils className="w-5 h-5 text-pink-300" />
                오늘의 급식 테이블
              </h3>

              {isLoadingMeals ? (
                <div className="bg-white/15 backdrop-blur-xl rounded-[32px] p-12 border border-white/20 shadow-xl text-center">
                  <RefreshCw className="w-10 h-10 text-white animate-spin mx-auto mb-4" />
                  <p className="text-sm font-semibold text-white/80">나이스 급식망에서 특식을 서칭하는 중...</p>
                </div>
              ) : mealsError ? (
                <div className="bg-red-500/20 text-white border border-red-500/30 rounded-[32px] p-6 text-center space-y-3 backdrop-blur-md">
                  <p className="text-sm font-semibold">{mealsError}</p>
                  <button
                    onClick={() => fetchMeals(savedSchool, selectedDate)}
                    className="text-xs font-bold text-red-600 bg-white hover:bg-white/90 transition-all px-4 py-2 rounded-xl inline-block shadow-md"
                  >
                    다시 시도하기
                  </button>
                </div>
              ) : meals.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="bg-white/15 backdrop-blur-xl rounded-[32px] p-10 border border-white/20 shadow-xl text-center space-y-4"
                >
                  <div className="text-5xl">🥣</div>
                  <div className="space-y-1.5">
                    <p className="text-lg font-bold text-white">오늘은 급식이 준비되지 않았어요.</p>
                    <p className="text-xs text-white/70 leading-relaxed max-w-xs mx-auto">
                      주말, 방학 또는 학교 휴업일일 수 있습니다. 건강하고 맛있는 홈메이드 식사를 즐겨보세요!
                    </p>
                  </div>
                </motion.div>
              ) : (
                <div className="space-y-6">
                  {meals.map((meal, index) => (
                    <motion.div
                      key={meal.mealCode}
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className="bg-white/15 backdrop-blur-xl rounded-[32px] border border-white/25 shadow-2xl overflow-hidden"
                    >
                      {/* Card Header */}
                      <div className="bg-white/10 px-6 py-4 flex items-center justify-between border-b border-white/15">
                        <div className="flex items-center gap-2.5">
                          <span className="bg-gradient-to-r from-indigo-500 to-pink-500 text-white font-black text-xs px-3 py-1 rounded-full shadow-md border border-white/20">
                            {meal.mealType}
                          </span>
                          <span className="text-xs text-white/80 flex items-center gap-1">
                            <Flame className="w-3.5 h-3.5 text-pink-300 animate-pulse" />
                            {meal.calories}
                          </span>
                        </div>
                        <span className="text-[10px] text-white/50 font-medium">NEIS OPEN API</span>
                      </div>

                      {/* Card Body */}
                      <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-5">
                        {/* Menus */}
                        <div className="space-y-3">
                          <h4 className="text-xs font-bold text-indigo-200 uppercase tracking-wider">오늘의 메뉴판</h4>
                          <div className="flex flex-wrap gap-2">
                            {meal.menu.map((menuItem, idx) => (
                              <span
                                key={idx}
                                className="bg-white/10 border border-white/15 hover:bg-white/20 transition-all px-3.5 py-2 rounded-xl text-white text-sm font-semibold inline-block"
                              >
                                {menuItem}
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* AI Speech Bubble section */}
                        <div className="border-t md:border-t-0 md:border-l border-dashed border-white/20 pt-4 md:pt-0 md:pl-5 flex flex-col justify-between">
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <h4 className="text-xs font-bold text-yellow-300 flex items-center gap-1.5">
                                <Sparkles className="w-4 h-4 animate-pulse text-yellow-300" />
                                AI 한줄평 요정
                              </h4>
                              {aiComments[meal.mealType] && (
                                <button
                                  onClick={() => copyToClipboard(aiComments[meal.mealType], meal.mealType)}
                                  className="text-white/60 hover:text-white p-1 hover:bg-white/10 rounded-lg transition-colors"
                                  title="복사하기"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>

                            <AnimatePresence mode="wait">
                              {loadingComments[meal.mealType] ? (
                                <motion.div
                                  key="loading"
                                  initial={{ opacity: 0 }}
                                  animate={{ opacity: 1 }}
                                  exit={{ opacity: 0 }}
                                  className="py-6 px-3 bg-white/5 rounded-2xl border border-white/10 flex flex-col items-center justify-center space-y-3"
                                >
                                  <div className="flex items-center space-x-1.5">
                                    <span className="w-2.5 h-2.5 bg-indigo-200 rounded-full animate-bounce" style={{ animationDelay: "0ms" }}></span>
                                    <span className="w-2.5 h-2.5 bg-purple-200 rounded-full animate-bounce" style={{ animationDelay: "150ms" }}></span>
                                    <span className="w-2.5 h-2.5 bg-pink-200 rounded-full animate-bounce" style={{ animationDelay: "300ms" }}></span>
                                  </div>
                                  <p className="text-[11px] font-bold text-indigo-100/90 animate-pulse text-center leading-relaxed">
                                    {loadingTexts[loadingTextIndex]}
                                  </p>
                                </motion.div>
                              ) : aiComments[meal.mealType] ? (
                                <motion.div
                                  key="comment"
                                  initial={{ opacity: 0, scale: 0.95 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  className="relative p-4.5 bg-indigo-950/40 rounded-2xl border border-indigo-400/30 shadow-lg"
                                >
                                  {/* Small Triangle decoration */}
                                  <div className="absolute top-1/2 -left-2 transform -translate-y-1/2 w-0 h-0 border-t-8 border-t-transparent border-r-8 border-r-indigo-950/40 border-b-8 border-b-transparent hidden md:block"></div>

                                  <p className="text-xs font-bold text-indigo-50 leading-relaxed text-left italic">
                                    💬 &quot;{aiComments[meal.mealType]}&quot;
                                  </p>

                                  {commentFallback[meal.mealType] && (
                                    <div className="text-[9px] text-pink-300 mt-2 text-right font-semibold">
                                      ✨ 로컬 위트 엔진 구동 중
                                    </div>
                                  )}
                                </motion.div>
                              ) : (
                                <motion.div
                                  key="empty"
                                  className="py-5 px-4 bg-white/5 rounded-2xl border border-white/10 text-center flex flex-col items-center justify-center space-y-2.5"
                                >
                                  <p className="text-[11px] text-white/60 font-medium">
                                    아직 작성된 한줄평이 없어요!
                                  </p>
                                  <button
                                    onClick={() => handleGenerateAiComment(meal)}
                                    className="px-4 py-2 bg-gradient-to-r from-yellow-400 to-orange-400 hover:from-yellow-500 hover:to-orange-500 text-slate-900 font-extrabold text-xs rounded-xl shadow-md hover:shadow-lg transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer"
                                  >
                                    <Sparkles className="w-3.5 h-3.5 text-slate-900" />
                                    AI 한줄평 분석 시작
                                  </button>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>

                          {aiComments[meal.mealType] && !loadingComments[meal.mealType] && (
                            <div className="flex justify-end gap-1.5 pt-3">
                              <button
                                onClick={() => handleGenerateAiComment(meal)}
                                className="text-[10px] font-bold text-indigo-200 hover:text-white flex items-center gap-1 hover:underline px-2 py-1 transition-colors"
                              >
                                <RefreshCw className="w-2.5 h-2.5 animate-spin-hover" />
                                다시 쓰기
                              </button>
                              <button
                                onClick={() => copyToClipboard(aiComments[meal.mealType], meal.mealType)}
                                className="text-[10px] font-bold text-indigo-950 bg-white hover:bg-white/90 px-3 py-1.5 rounded-lg transition-all shadow-sm flex items-center gap-1 active:scale-95"
                              >
                                <Share2 className="w-2.5 h-2.5" />
                                카톡용 복사
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>

            {/* Connection Status Indicator */}
            <div className="mt-8 bg-white/10 rounded-2xl p-4 border border-white/15 flex items-center justify-between">
              <div>
                <p className="text-[9px] uppercase tracking-widest text-white/50 mb-0.5">Gemini Secure Connection</p>
                <div className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></div>
                  <span className="text-xs text-white/80 font-semibold">Gemini-3.5-Flash Active</span>
                </div>
              </div>
              <Info className="w-4 h-4 text-white/30" />
            </div>
          </div>
        )}
      </main>

      {/* Floating School Search Modal */}
      <AnimatePresence>
        {showSearchModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-slate-900/80 backdrop-blur-2xl w-full max-w-md rounded-[32px] shadow-2xl overflow-hidden border border-white/15 flex flex-col max-h-[85vh] text-white"
            >
              <div className="p-5 border-b border-white/10 flex items-center justify-between bg-white/5">
                <div className="flex items-center gap-2.5">
                  <School className="w-5 h-5 text-indigo-300" />
                  <h3 className="font-extrabold text-white text-base">학교 변경하기</h3>
                </div>
                <button
                  onClick={() => {
                    setShowSearchModal(false);
                    setSearchedSchools([]);
                    setSearchKeyword("");
                  }}
                  className="p-1.5 hover:bg-white/10 rounded-xl text-white/60 hover:text-white transition-all"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 space-y-4 overflow-y-auto flex-1">
                <div className="relative flex items-center">
                  <Search className="absolute left-3.5 text-white/50 w-4 h-4" />
                  <input
                    type="text"
                    placeholder="학교명을 입력하세요 (예: 서울중학, 영등포고)"
                    value={searchKeyword}
                    onChange={(e) => setSearchKeyword(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && searchSchools()}
                    className="w-full pl-10 pr-20 py-3 rounded-xl bg-white/10 border border-white/15 focus:border-white/40 outline-none text-sm font-medium text-white placeholder:text-white/40"
                  />
                  <button
                    onClick={searchSchools}
                    disabled={isSearching}
                    className="absolute right-1.5 px-3 py-1.5 bg-white text-indigo-900 font-bold text-xs rounded-lg transition-all active:scale-95"
                  >
                    검색
                  </button>
                </div>

                {isSearching && (
                  <p className="text-xs text-white/60 animate-pulse text-center py-2">열심히 검색 중...</p>
                )}

                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {searchedSchools.length > 0 ? (
                    searchedSchools.map((school) => (
                      <button
                        key={school.schoolCode}
                        onClick={() => handleSelectSchool(school)}
                        className="w-full p-3.5 hover:bg-white/10 border border-white/10 hover:border-white/20 rounded-xl transition-all text-left flex items-start gap-3"
                      >
                        <School className="w-4 h-4 text-indigo-300 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-bold text-white text-xs flex items-center gap-1.5">
                            {school.schoolName}
                            <span className="text-[9px] bg-white/20 text-white px-2 py-0.5 rounded font-normal border border-white/10">
                              {school.schoolLevel}
                            </span>
                          </div>
                          <div className="text-[10px] text-white/60 mt-1">{school.address}</div>
                        </div>
                      </button>
                    ))
                  ) : searchKeyword && !isSearching ? (
                    <p className="text-xs text-white/40 text-center py-8">검색된 학교가 없습니다.</p>
                  ) : (
                    <div className="text-center py-6 text-white/40 text-xs space-y-1">
                      <p>전국 모든 초·중·고등학교 조회가 가능합니다.</p>
                      <p className="text-[10px] text-white/30">정확한 학교 명칭을 활용하면 쉽게 찾을 수 있어요!</p>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Copy Toast Alert */}
      <AnimatePresence>
        {showShareToast && (
          <motion.div
            initial={{ opacity: 0, y: 50, x: "-50%" }}
            animate={{ opacity: 1, y: 0, x: "-50%" }}
            exit={{ opacity: 0, y: 50, x: "-50%" }}
            className="fixed bottom-6 left-1/2 z-50 bg-white text-slate-900 text-xs font-bold py-3 px-6 rounded-full shadow-2xl flex items-center space-x-2 border border-white/30 backdrop-blur-md"
          >
            <Sparkles className="w-4 h-4 text-indigo-600 animate-spin" />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
