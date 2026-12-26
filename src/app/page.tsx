 "use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, ArrowDownLeft, ArrowUpLeft, Bell, BookOpen,
  CalendarDays, Check, ChevronDown, CircleHelp, CreditCard,
  FileText, GraduationCap, HandCoins, LayoutDashboard, ListChecks,
  Menu, Plus, Search, Settings2, ShieldCheck, Sparkles,
  Target, Trash2, Wallet, X, Brain, Timer, ClipboardList, CalendarPlus,
  Receipt, TrendingUp, RefreshCw, Download, Pencil, LogOut, LockKeyhole, type LucideIcon
} from "lucide-react";

type Tx = {
  id: string; type: "income" | "expense" | "transfer"; amount: number;
  title: string; person: string; purpose: string; category: string;
  account: string; destinationAccount?: string; date: string; note: string;
};
type Exam = { id: string; subject: string; title: string; date: string; chapters: string; difficulty: string; hours: number };
type Task = { id: string; title: string; subject: string; due: string; done: boolean; kind: string };
type Subject = { id: string; name: string; color: string; teacher: string };
type Flash = {id:string; subject:string; front:string; back:string; box:number};
type Grade = {id:string; subject:string; title:string; score:number; total:number; date:string; note:string};
type Account = {id:string; name:string; balance:number; kind:string};
type Budget = {id:string; category:string; limit:number; month:string; spent?:number};
type Debt = {id:string; person:string; amount:number; direction:"owed"|"receivable"; due:string; note:string; paid:number};
type Note = {id:string; title:string; body:string; updatedAt:string; tag:string};
type StudyPlan = { id:string; examId:string|null; title:string; planStart:string; planEnd:string; status:string; createdAt:string };
type StudySession = { id:string; planId:string|null; subjectId:string|null; subjectTitle:string; title:string; scheduledStart:string|null; scheduledEnd:string|null; actualMinutes:number|null; status:string; notes:string };

type AuthUser = { id: string; username: string; displayName: string | null };
type AccountApiRecord = { id: string; name: string; kind?: string | null; opening_balance?: number | string | null };
type TransactionApiRecord = { id: string; type: Tx["type"]; amount: number | string; title?: string | null; person?: string | null; purpose?: string | null; category?: string | null; account?: string | null; destination_account?: string | null; date: string; note?: string | null };
type BudgetApiRecord = { id: string; category: string; limit: number | string; month: string; spent?: number | string | null };
type DebtApiRecord = { id: string; person?: string | null; amount: number | string; direction: string; due?: string | null; note?: string | null; paid?: number | string | null };
type AccountsApiResponse = { error?: string; accounts?: AccountApiRecord[] };
type TransactionsApiResponse = { error?: string; transactions?: TransactionApiRecord[] };
type BudgetsApiResponse = { error?: string; budgets?: BudgetApiRecord[] };
type DebtsApiResponse = { error?: string; debts?: DebtApiRecord[] };
type DialogField = { key:string; label:string; type?:"text"|"number"|"date"|"datetime-local"|"textarea"|"select"; value?:string; placeholder?:string; required?:boolean; min?:number; step?:string; options?:string[] };
type AppDialog = { title:string; description?:string; fields:DialogField[]; confirmLabel?:string; danger?:boolean; onSubmit:(values:Record<string,string>)=>void|boolean|Promise<void|boolean> };

const money = (n: number) => new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 0 }).format(Math.round(Number.isFinite(n) ? n : 0)) + " تومان";
const localDateKey = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
const localMonthKey = (date = new Date()) => localDateKey(date).slice(0,7);
const today = localDateKey();
const localDateTimeValue = (value:string|null|undefined) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n:number) => String(n).padStart(2,"0");
  return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};
const validAmount = (value: number) => Number.isSafeInteger(value) && value > 0;
function writeStore(key:string, value:unknown):boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem("aryon-v2-" + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
function Sidebar({page,setPage,open,close,user,onLogout}:{page:string;setPage:(v:string)=>void;open:boolean;close:()=>void;user:AuthUser;onLogout:()=>void}) {
  const groups = [
    {label:"نمای کلی",items:[["داشبورد","dashboard",LayoutDashboard]]},
    {label:"مدیریت مالی",items:[["مرکز مالی","finance",Wallet],["تراکنش‌ها","transactions",Receipt],["حساب‌ها و بودجه","accounts",CreditCard],["بدهی و طلب","debts",HandCoins],["گزارش‌ها","reports",TrendingUp]]},
    {label:"مدیریت مطالعه",items:[["مرکز مطالعه","study",GraduationCap],["برنامه امتحانی","exams",CalendarDays],["برنامه مطالعاتی","studyplan",ListChecks],["تکالیف و پروژه‌ها","tasks",ClipboardList],["فلش‌کارت و مرور","flashcards",Brain],["تمرکز و تایمر","focus",Timer],["نمرات و پیشرفت","grades",Target]]},
    {label:"زندگی روزمره",items:[["تقویم و برنامه‌ها","calendar",CalendarPlus],["یادداشت‌ها","notes",FileText]]}
  ] as const;
  return <>
    {open && <button className="scrim" onClick={close} aria-label="بستن منو"/>}
    <aside className={`sidebar ${open?"open":""}`}>
      <div className="brand"><div className="brandmark">A</div><div><b>ARYON</b><small>زندگی، منظم‌تر</small></div><button className="close" onClick={close}><X size={18}/></button></div>
      <button type="button" className="profile" onClick={()=>{setPage("settings");close();}} aria-label="مدیریت فضای شخصی"><div className="avatar">{(user.displayName || user.username).slice(0,1).toLocaleUpperCase("fa-IR")}</div><div><b>{user.displayName || user.username}</b><small>@{user.username} · حساب شخصی</small></div><ChevronDown size={15}/></button>
      <nav>{groups.map(g=><div className="navgroup" key={g.label}><label>{g.label}</label>{g.items.map(([label,id,Icon])=><button key={id} onClick={()=>{setPage(id);close();}} className={`navitem ${page===id?"selected":""}`}><Icon size={17}/><span>{label}</span>{page===id&&<i/>}</button>)}</div>)}</nav>
      <div className="sidebottom"><div className="privacy"><ShieldCheck size={16}/> اطلاعاتت خصوصی می‌ماند</div><button className="navitem" onClick={()=>{setPage("settings");close();}}><Settings2 size={17}/>تنظیمات</button><button className="navitem" onClick={()=>{setPage("help");close();}}><CircleHelp size={17}/>راهنما</button><button className="navitem logoutitem" onClick={onLogout}><LogOut size={17}/>خروج از حساب</button><small className="version">ARYON · نسخهٔ ۰.۵.۶</small></div>
    </aside>
  </>;
}

function Field({label,children}:{label:string;children:React.ReactNode}) { return <label className="field"><span>{label}</span>{children}</label>; }
function Stat({label,value,detail,icon:Icon,tone}:{label:string;value:string;detail:string;icon:LucideIcon;tone:string}) {
  return <article className="stat"><div className="stathead"><span>{label}</span><i className={tone}><Icon size={18}/></i></div><strong>{value}</strong><small>{detail}</small></article>;
}
function Empty({title,desc,action}:{title:string;desc:string;action?:React.ReactNode}) { return <div className="empty"><div className="emptyicon"><Sparkles size={22}/></div><b>{title}</b><p>{desc}</p>{action}</div>; }

export default function Aryon() {
  const [page,setPage]=useState("dashboard");
  const [hydrated,setHydrated]=useState(false);
  const [hydratedUserId,setHydratedUserId]=useState<string|null>(null);
  const [authState,setAuthState]=useState<"checking"|"signedOut"|"signedIn">("checking");
  const [currentUser,setCurrentUser]=useState<AuthUser|null>(null);
  const [authMode,setAuthMode]=useState<"login"|"register">("login");
  const [authBusy,setAuthBusy]=useState(false);
  const [authError,setAuthError]=useState("");
  const [authForm,setAuthForm]=useState({username:"",displayName:"",password:"",confirmPassword:"",registrationKey:""});
  const [profileName,setProfileName]=useState("");
  const [currentPassword,setCurrentPassword]=useState("");
  const [newPassword,setNewPassword]=useState("");
  const [confirmNewPassword,setConfirmNewPassword]=useState("");
  const [profileBusy,setProfileBusy]=useState(false);
  const [mobile,setMobile]=useState(false);
  const [tx,setTx]=useState<Tx[]>([]);
  const [exams,setExams]=useState<Exam[]>([]);
  const [tasks,setTasks]=useState<Task[]>([]);
  const [subjects,setSubjects]=useState<Subject[]>([]);
  const [modal,setModal]=useState<"tx"|"exam"|"task"|"subject"|null>(null);
  const [appDialog,setAppDialog]=useState<AppDialog|null>(null);
  const [dialogValues,setDialogValues]=useState<Record<string,string>>({});
  const [dialogBusy,setDialogBusy]=useState(false);
  const [flashcards,setFlashcards]=useState<Flash[]>([]);
  const [grades,setGrades]=useState<Grade[]>([]);
  const [accounts,setAccounts]=useState<Account[]>([]);
  const [financeReady,setFinanceReady]=useState(false);
  const [financeBusy,setFinanceBusy]=useState(false);
  const [studyReady,setStudyReady]=useState(false);
  const [budgets,setBudgets]=useState<Budget[]>([]);
  const [debts,setDebts]=useState<Debt[]>([]);
  const [notes,setNotes]=useState<Note[]>([]);
  const [activeFlash,setActiveFlash]=useState(0);
  const [notifications,setNotifications]=useState(false);
  const notifiedRef=useRef<Set<string>>(new Set());
  const [txType,setTxType]=useState<"income"|"expense"|"transfer">("expense");
  const [period,setPeriod]=useState("ماه جاری");
  const [search,setSearch]=useState("");
  const [notice,setNotice]=useState("");
  const [studyPlans,setStudyPlans]=useState<StudyPlan[]>([]);
  const [studySessions,setStudySessions]=useState<StudySession[]>([]);
  const [focusMinutes,setFocusMinutes]=useState(25);
  const [seconds,setSeconds]=useState(1500);
  const [running,setRunning]=useState(false);
  const [flashFront,setFlashFront]=useState(true);
  const [txForm,setTxForm]=useState({amount:"",title:"",person:"",purpose:"",category:"خوراک و خرید",account:"کارت بانکی",toAccount:"نقدی",date:today,note:""});
  const [examForm,setExamForm]=useState({subject:"ریاضی",title:"امتحان",date:today,chapters:"",difficulty:"متوسط",hours:"2"});
  const [taskForm,setTaskForm]=useState({title:"",subject:"ریاضی",due:today,kind:"تکلیف"});
  const [subjectForm,setSubjectForm]=useState({name:"",teacher:"",color:"#8c7aaa"});

  const currentUserId=currentUser?.id;

  const openDialog=(config:AppDialog)=>{
    setDialogValues(Object.fromEntries(config.fields.map(f=>[f.key,f.value??""])));
    setDialogBusy(false);
    setAppDialog(config);
  };
  const submitDialog=async()=>{
    if(!appDialog||dialogBusy)return;
    for(const field of appDialog.fields){
      if(field.required!==false&&!String(dialogValues[field.key]??"").trim()){
        setNotice(`فیلد «${field.label}» را تکمیل کن.`);
        return;
      }
    }
    setDialogBusy(true);
    try{
      const result=await appDialog.onSubmit(dialogValues);
      if(result===false)return;
      setAppDialog(null);
    }catch(error){
      setNotice(error instanceof Error?error.message:"عملیات انجام نشد. دوباره تلاش کن.");
    }finally{
      setDialogBusy(false);
    }
  };
  const askConfirm=(title:string,description:string,onConfirm:()=>void|Promise<void>,danger=true)=>openDialog({title,description,fields:[],confirmLabel:"بله، ادامه بده",danger,onSubmit:onConfirm});

  const refreshFinance = useCallback(async () => {
    const [accountsResponse, transactionsResponse] = await Promise.all([
      fetch("/api/finance/accounts", { cache: "no-store" }),
      fetch("/api/finance/transactions?limit=500", { cache: "no-store" })
    ]);
    const accountsData: AccountsApiResponse = await accountsResponse.json().catch(() => ({}));
    const transactionsData: TransactionsApiResponse = await transactionsResponse.json().catch(() => ({}));
    if (!accountsResponse.ok) throw new Error(accountsData.error || "دریافت حساب‌ها ناموفق بود.");
    if (!transactionsResponse.ok) throw new Error(transactionsData.error || "دریافت تراکنش‌ها ناموفق بود.");
    const nextAccounts: Account[] = (accountsData.accounts || []).map(a => ({
      id: String(a.id), name: String(a.name), kind: String(a.kind || "شخصی"), balance: Number(a.opening_balance || 0)
    }));
    const nextTransactions: Tx[] = (transactionsData.transactions || []).map(t => ({
      id: String(t.id), type: t.type, amount: Number(t.amount), title: t.title || "", person: t.person || "",
      purpose: t.purpose || "", category: t.category || "سایر", account: t.account || "",
      destinationAccount: t.destination_account || undefined, date: t.date, note: t.note || ""
    }));
    setAccounts(nextAccounts);
    setTx(nextTransactions);
    setTxForm(v => ({ ...v, account: nextAccounts[0]?.name || "", toAccount: nextAccounts[1]?.name || nextAccounts[0]?.name || "" }));
  }, []);


  const refreshBudgets = useCallback(async () => {
  const response = await fetch("/api/finance/budgets", {
    cache: "no-store"
  });

  const data: BudgetsApiResponse = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || "دریافت بودجه‌ها ناموفق بود.");
  }

  const nextBudgets: Budget[] = (data.budgets || []).map(b => ({
    id: String(b.id),
    category: String(b.category),
    limit: Number(b.limit),
    month: String(b.month),
    spent: Number(b.spent || 0)
  }));

  setBudgets(nextBudgets);
}, []);

const refreshDebts = useCallback(async () => {
  const response = await fetch("/api/finance/debts", {
    cache: "no-store"
  });

  const data: DebtsApiResponse = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || "دریافت بدهی‌ها ناموفق بود.");
  }

  const nextDebts: Debt[] = (data.debts || []).map(d => ({
    id: String(d.id),
    person: String(d.person || ""),
    amount: Number(d.amount),
    direction: d.direction === "owed" ? "owed" : "receivable",
    due: String(d.due || ""),
    note: String(d.note || ""),
    paid: Number(d.paid || 0)
  }));

  setDebts(nextDebts);
}, []);

  const refreshStudy = useCallback(async () => {
    const endpoints = [
      "/api/study/subjects",
      "/api/study/exams",
      "/api/study/tasks",
      "/api/study/flashcards",
      "/api/study/grades",
      "/api/study/plans",
      "/api/study/sessions",
      "/api/study/notes"
    ] as const;

    const responses = await Promise.all(
      endpoints.map(url => fetch(url, { cache: "no-store" }))
    );
    const payloads = await Promise.all(
      responses.map(response => response.json().catch(() => ({})))
    );

    const failedIndex = responses.findIndex(response => !response.ok);
    if (failedIndex >= 0) {
      const message = (payloads[failedIndex] as { error?: string }).error;
      throw new Error(message || "دریافت اطلاعات درسی ناموفق بود.");
    }

    const [subjectsData, examsData, tasksData, flashcardsData, gradesData, plansData, sessionsData, notesData] = payloads as any[];

    setSubjects((subjectsData.subjects || []).map((item: any) => ({
      id: String(item.id),
      name: String(item.name || ""),
      color: String(item.color || "#B49A75"),
      teacher: String(item.teacher || "")
    })));

    setExams((examsData.exams || []).map((item: any) => ({
      id: String(item.id),
      subject: String(item.subject || ""),
      title: String(item.title || ""),
      date: String(item.date || ""),
      chapters: String(item.chapters || ""),
      difficulty: String(item.difficulty || "متوسط"),
      hours: Number(item.hours || 1)
    })));

    setTasks((tasksData.tasks || []).map((item: any) => ({
      id: String(item.id),
      title: String(item.title || ""),
      subject: String(item.subject || ""),
      due: String(item.due || ""),
      done: Boolean(item.done),
      kind: String(item.kind || "تکلیف")
    })));

    setFlashcards((flashcardsData.flashcards || []).map((item: any) => ({
      id: String(item.id),
      subject: String(item.subject || ""),
      front: String(item.front || ""),
      back: String(item.back || ""),
      box: Math.max(0, Math.min(5, Number(item.box || 0)))
    })));

    setGrades((gradesData.grades || []).map((item: any) => ({
      id: String(item.id),
      subject: String(item.subject || ""),
      title: String(item.title || ""),
      score: Number(item.score),
      total: Number(item.total),
      date: String(item.date || ""),
      note: String(item.note || "")
    })));

    setStudyPlans((plansData.plans || []).map((item:any) => ({
      id: String(item.id),
      examId: item.exam_id ? String(item.exam_id) : null,
      title: String(item.title || ""),
      planStart: String(item.plan_start || "").slice(0,10),
      planEnd: String(item.plan_end || "").slice(0,10),
      status: String(item.status || "active"),
      createdAt: String(item.created_at || "")
    })));

    setStudySessions((sessionsData.sessions || []).map((item:any) => ({
      id: String(item.id),
      planId: item.plan_id ? String(item.plan_id) : null,
      subjectId: item.subject_id ? String(item.subject_id) : null,
      subjectTitle: String(item.subject_title || ""),
      title: String(item.title || ""),
      scheduledStart: item.scheduled_start ? String(item.scheduled_start) : null,
      scheduledEnd: item.scheduled_end ? String(item.scheduled_end) : null,
      actualMinutes: item.actual_minutes == null ? null : Number(item.actual_minutes),
      status: String(item.status || "planned"),
      notes: String(item.notes || "")
    })));

    setNotes((notesData.notes || []).map((item: any) => ({
      id: String(item.id),
      title: String(item.title || ""),
      body: String(item.body || ""),
      tag: String(item.tag || "عمومی"),
      updatedAt: String(item.updatedAt || "")
    })));

    setActiveFlash(0);
    setFlashFront(true);
  }, []);

  useEffect(()=>{
    let active=true;
    fetch("/api/auth/me",{cache:"no-store"})
      .then(async response=>{
        if(response.status===401)return null;
        if(!response.ok)throw new Error("auth service unavailable");
        return response.json();
      })
      .then(data=>{if(!active)return; if(data?.user){setCurrentUser(data.user);setProfileName(data.user.displayName||data.user.username);setAuthState("signedIn");}else{setAuthState("signedOut");}})
      .catch(()=>{if(active){setAuthError("ارتباط با سرویس حساب کاربری برقرار نشد. سرور و تنظیمات دیتابیس را بررسی کن.");setAuthState("signedOut");}});
    return ()=>{active=false;};
  },[]);

  /* Load old browser data once, import it, then use PostgreSQL as the source of truth. */
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!currentUserId) return;

    let active = true;
    const prefix = `user-${currentUserId}-`;
    const readLegacy = (name: string): unknown => {
      try {
        const raw = window.localStorage.getItem(`aryon-v2-${prefix}${name}`);
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    };

    setHydrated(false);
    setFinanceReady(false);
    setStudyReady(false);

    const legacySubjects = readLegacy("subjects");
    const legacyExams = readLegacy("exams");
    const legacyTasks = readLegacy("tasks");
    const legacyFlashcards = readLegacy("flashcards");
    const legacyGrades = readLegacy("grades");
    const legacyNotes = readLegacy("notes");
    const legacyFocusMinutes = readLegacy("focusMinutes");

    // Keep a visible local copy until the database import and refresh both succeed.
    setSubjects(Array.isArray(legacySubjects) ? legacySubjects as Subject[] : []);
    setExams(Array.isArray(legacyExams) ? legacyExams as Exam[] : []);
    setTasks(Array.isArray(legacyTasks) ? legacyTasks as Task[] : []);
    setFlashcards(Array.isArray(legacyFlashcards) ? legacyFlashcards as Flash[] : []);
    setGrades(Array.isArray(legacyGrades) ? legacyGrades as Grade[] : []);
    setNotes(Array.isArray(legacyNotes) ? legacyNotes as Note[] : []);
    setFocusMinutes(typeof legacyFocusMinutes === "number" ? legacyFocusMinutes : 25);
    setSeconds((typeof legacyFocusMinutes === "number" ? legacyFocusMinutes : 25) * 60);
    setActiveFlash(0);
    setFlashFront(true);

    const migrateAndLoadStudy = async () => {
      const migrationResponse = await fetch("/api/study/migrate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjects: Array.isArray(legacySubjects) ? legacySubjects : [],
          exams: Array.isArray(legacyExams) ? legacyExams : [],
          tasks: Array.isArray(legacyTasks) ? legacyTasks : [],
          flashcards: Array.isArray(legacyFlashcards) ? legacyFlashcards : [],
          grades: Array.isArray(legacyGrades) ? legacyGrades : [],
          notes: Array.isArray(legacyNotes) ? legacyNotes : [],
          plan: [],
          availableHours: 3
        })
      });
      const migrationData = await migrationResponse.json().catch(() => ({}));
      if (!migrationResponse.ok) {
        throw new Error(migrationData.error || "انتقال اطلاعات قدیمی درسی ناموفق بود.");
      }
      await refreshStudy();
    };

    const loadAll = async () => {
      let studyError: unknown = null;
      try {
        await migrateAndLoadStudy();
        if (active) setStudyReady(true);
      } catch (error) {
        studyError = error;
        if (active) setStudyReady(false);
      }

      const financeResults = await Promise.allSettled([
        refreshFinance(),
        refreshBudgets(),
        refreshDebts()
      ]);

      if (!active) return;

      setFinanceReady(financeResults[0].status === "fulfilled");
      setHydratedUserId(currentUserId);
      setHydrated(true);

      const financeFailure = financeResults.find(result => result.status === "rejected");
      if (studyError) {
        setNotice(studyError instanceof Error ? studyError.message : "اطلاعات درسی از دیتابیس دریافت نشد؛ داده‌های قبلی در مرورگر حفظ شده‌اند.");
      } else if (financeFailure?.status === "rejected") {
        const reason = financeFailure.reason;
        setNotice(reason instanceof Error ? reason.message : "بخشی از اطلاعات مالی دریافت نشد؛ صفحه را تازه‌سازی کن.");
      } else {
        setNotice("اطلاعات مالی و درسی از دیتابیس دریافت شد. یادداشت‌ها همچنان روی همین دستگاه ذخیره می‌شوند.");
      }
    };

    void loadAll();

    return () => {
      active = false;
    };
  }, [currentUserId, refreshFinance, refreshBudgets, refreshDebts, refreshStudy]);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!hydrated || !currentUserId || hydratedUserId !== currentUserId || typeof window === "undefined") return;
    const prefix = `user-${currentUserId}-`;
    // The old study keys remain untouched as a safety copy; only the timer preference stays local.
    const saved = writeStore(prefix + "focusMinutes", focusMinutes);
    if (!saved) console.warn("Aryon: timer preference could not be saved to browser storage.");
  }, [focusMinutes, hydrated, currentUserId, hydratedUserId]);

  useEffect(()=>{if(!notifications||typeof window==="undefined"||!("Notification" in window)||Notification.permission!=="granted")return;const check=()=>{const now=localDateKey();exams.filter(e=>e.date===now).forEach(e=>{const key="exam-"+e.id+"-"+now;if(!notifiedRef.current.has(key)){new Notification("امتحان امروز",{body:`${e.subject} · ${e.title}`});notifiedRef.current.add(key);}});tasks.filter(t=>!t.done&&t.due===now).forEach(t=>{const key="task-"+t.id+"-"+now;if(!notifiedRef.current.has(key)){new Notification("موعد انجام کار",{body:`${t.subject} · ${t.title}`});notifiedRef.current.add(key);}});};check();const timer=window.setInterval(check,60*60*1000);return()=>window.clearInterval(timer);},[notifications,exams,tasks]);
  useEffect(()=>{if(!running)return;const t=setInterval(()=>setSeconds(s=>{if(s<=1){setRunning(false);setNotice("زمان تمرکز به پایان رسید.");return 0;}return s-1;}),1000);return()=>clearInterval(t);},[running]);


  const income=tx.filter(x=>x.type==="income").reduce((a,b)=>a+b.amount,0);
  const expense=tx.filter(x=>x.type==="expense").reduce((a,b)=>a+b.amount,0);
  const balance=accounts.reduce((sum,a)=>sum+a.balance,0)+income-expense;
  const filteredTx=useMemo(()=>tx.filter(x=>{
    const haystack=(x.title+" "+x.person+" "+x.purpose+" "+x.category+" "+x.account+" "+x.note).toLocaleLowerCase("fa-IR");
    const matchesText=haystack.includes(search.toLocaleLowerCase("fa-IR"));
    const matchesPeriod=period==="همه زمان‌ها" || x.date.startsWith(localMonthKey());
    return matchesText&&matchesPeriod;
  }),[tx,search,period]);
  const accountBalances=useMemo(()=>accounts.map(a=>({ ...a, currentBalance:a.balance+tx.reduce((sum,t)=>sum+(t.account===a.name?(t.type==="income"?t.amount:t.type==="expense"?-t.amount:t.type==="transfer"?-t.amount:0):0)+(t.type==="transfer"&&t.destinationAccount===a.name?t.amount:0),0) })),[accounts,tx]);
  const addTx=async()=>{
    const amount=Number(txForm.amount);
    if(!validAmount(amount)||!txForm.title.trim()||!txForm.date){setNotice("عنوان، تاریخ و مبلغ صحیح به تومان را وارد کن.");return;}
    const source=accounts.find(a=>a.name===txForm.account);
    const destination=accounts.find(a=>a.name===txForm.toAccount);
    if(!source){setNotice("ابتدا یک حساب معتبر بساز و انتخاب کن.");return;}
    if(txType==="transfer"&&(!destination||source.id===destination.id)){setNotice("حساب مبدأ و مقصد باید معتبر و متفاوت باشند.");return;}
    setFinanceBusy(true);
    try{
      const response=await fetch("/api/finance/transactions",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({type:txType,amount,title:txForm.title.trim(),person:txForm.person,purpose:txForm.purpose,category:txForm.category,accountId:source.id,destinationAccountId:txType==="transfer"?destination?.id:null,date:txForm.date,note:txForm.note})});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||"ثبت تراکنش ناموفق بود.");
      await refreshFinance();
      setTxForm(v=>({...v,amount:"",title:"",person:"",purpose:"",note:"",date:today}));
      setModal(null);setNotice("تراکنش در دیتابیس ثبت شد.");
    }catch(error){setNotice(error instanceof Error?error.message:"خطا در ثبت تراکنش.");}
    finally{setFinanceBusy(false);}
  };
  const addExam = async () => {
    if (!studyReady) { setNotice("اتصال بخش درسی به دیتابیس هنوز آماده نیست."); return; }
    const hours = Number(examForm.hours);
    const subjectName = examForm.subject.trim();
    if (!examForm.title.trim() || !subjectName || !examForm.date || !Number.isInteger(hours) || hours < 1 || hours > 100) {
      setNotice("نام درس، عنوان امتحان، تاریخ و ساعت مطالعهٔ معتبر را وارد کن.");
      return;
    }
    try {
      let subject = subjects.find(item => item.name.trim().toLocaleLowerCase("fa-IR") === subjectName.toLocaleLowerCase("fa-IR"));
      if (!subject) {
        const subjectResponse = await fetch("/api/study/subjects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: subjectName, description: "", teacher: "", color: "#B49A75", isActive: true })
        });
        const subjectData = await subjectResponse.json().catch(() => ({}));
        if (!subjectResponse.ok) throw new Error(subjectData.error || "ثبت درس جدید ناموفق بود.");
        await refreshStudy();
        subject = subjects.find(item => item.name.trim().toLocaleLowerCase("fa-IR") === subjectName.toLocaleLowerCase("fa-IR"));
        if (!subject) {
          const refreshed = await fetch("/api/study/subjects", { cache: "no-store" });
          const refreshedData = await refreshed.json().catch(() => ({}));
          const subjectRows = Array.isArray(refreshedData.subjects) ? refreshedData.subjects : [];
          const match = subjectRows.find((item: any) => String(item.name || "").trim().toLocaleLowerCase("fa-IR") === subjectName.toLocaleLowerCase("fa-IR"));
          if (match) subject = { ...match, name: String(match.name || subjectName) } as typeof subjects[number];
        }
      }
      if (!subject) throw new Error("درس ثبت شد، اما دریافت شناسهٔ آن ناموفق بود. دوباره امتحان را ثبت کن.");
      const response = await fetch("/api/study/exams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectId: subject.id,
          title: examForm.title.trim(),
          date: examForm.date,
          chapters: examForm.chapters,
          difficulty: examForm.difficulty,
          hours
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "ثبت امتحان ناموفق بود.");
      await refreshStudy();
      setModal(null);
      setNotice("امتحان در دیتابیس ثبت شد.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "خطا در ثبت امتحان.");
    }
  };

  const addTask = async () => {
    if (!studyReady) { setNotice("اتصال بخش درسی به دیتابیس هنوز آماده نیست."); return; }
    if (!taskForm.title.trim() || !taskForm.due || !taskForm.subject.trim()) {
      setNotice("عنوان، درس و مهلت معتبر وارد کن.");
      return;
    }
    try {
      const response = await fetch("/api/study/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...taskForm, title: taskForm.title.trim() })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "ثبت تکلیف ناموفق بود.");
      await refreshStudy();
      setModal(null);
      setNotice("تکلیف در دیتابیس ثبت شد.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "خطا در ثبت تکلیف.");
    }
  };

  const addSubject = async () => {
    if (!studyReady) { setNotice("اتصال بخش درسی به دیتابیس هنوز آماده نیست."); return; }
    const name = subjectForm.name.trim();
    if (!name) { setNotice("نام درس را وارد کن."); return; }
    if (subjects.some(subject => subject.name.toLocaleLowerCase("fa-IR") === name.toLocaleLowerCase("fa-IR"))) {
      setNotice("این درس قبلاً ثبت شده است.");
      return;
    }
    try {
      const response = await fetch("/api/study/subjects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subjectForm)
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "ثبت درس ناموفق بود.");
      await refreshStudy();
      setExamForm(v => ({ ...v, subject: name }));
      setTaskForm(v => ({ ...v, subject: name }));
      setModal(null);
      setSubjectForm({ name: "", teacher: "", color: "#8c7aaa" });
      setNotice("درس در دیتابیس ثبت شد.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "خطا در ثبت درس.");
    }
  };

  const createStudyPlan = () => {
    if (!studyReady) { setNotice("اتصال بخش درسی به دیتابیس هنوز آماده نیست."); return; }
    const examOptions = ["بدون اتصال به امتحان", ...exams.map(e => `${e.subject} — ${e.title}`)];
    openDialog({
      title: "ایجاد برنامهٔ مطالعاتی",
      description: "بازهٔ زمانی برنامه را مشخص کن؛ سپس می‌توانی جلسات مطالعه را به آن اضافه کنی.",
      fields: [
        { key:"title", label:"عنوان برنامه", value:"برنامهٔ مطالعه", required:true },
        { key:"planStart", label:"تاریخ شروع", type:"date", value:today, required:true },
        { key:"planEnd", label:"تاریخ پایان", type:"date", value:today, required:true },
        { key:"exam", label:"امتحان مرتبط (اختیاری)", type:"select", value:examOptions[0], options:examOptions, required:false }
      ],
      confirmLabel:"ایجاد برنامه",
      onSubmit: async values => {
        if (values.planEnd < values.planStart) { setNotice("تاریخ پایان باید بعد از تاریخ شروع باشد."); return false; }
        const selectedExam = exams.find(e => `${e.subject} — ${e.title}` === values.exam);
        const response = await fetch("/api/study/plans", {
          method:"POST",
          headers:{"Content-Type":"application/json"},
          body:JSON.stringify({ title:values.title.trim(), planStart:values.planStart, planEnd:values.planEnd, examId:selectedExam?.id || null, items:[] })
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) { setNotice(data.error || "ایجاد برنامه ناموفق بود."); return false; }
        await refreshStudy();
        setNotice("برنامهٔ مطالعاتی در دیتابیس ایجاد شد.");
      }
    });
  };

  const addStudySession = (plan:StudyPlan) => {
    if (!studyReady) { setNotice("اتصال بخش درسی به دیتابیس هنوز آماده نیست."); return; }
    const start = new Date();
    start.setMinutes(Math.ceil(start.getMinutes()/5)*5,0,0);
    const end = new Date(start.getTime()+60*60*1000);
    const pad = (n:number) => String(n).padStart(2,"0");
    const toLocal = (d:Date) => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    openDialog({
      title:"افزودن جلسهٔ مطالعه",
      description:`جلسه به برنامهٔ «${plan.title}» اضافه می‌شود.`,
      fields:[
        {key:"title",label:"عنوان جلسه",value:"مطالعه و تمرین",required:true},
        {key:"subject",label:"درس (اختیاری)",type:"text",value:"",placeholder:"نام درس را وارد کن؛ مثلاً ریاضی",required:false},
        {key:"start",label:"زمان شروع",type:"datetime-local",value:toLocal(start),required:true},
        {key:"end",label:"زمان پایان",type:"datetime-local",value:toLocal(end),required:true},
        {key:"notes",label:"توضیحات",type:"textarea",required:false}
      ],
      confirmLabel:"ثبت جلسه",
      onSubmit:async values=>{
        const startDate = new Date(values.start);
        const endDate = new Date(values.end);
        if (!values.title.trim() || Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate<=startDate) { setNotice("عنوان و بازهٔ زمانی جلسه را درست وارد کن."); return false; }
        const subjectName = String(values.subject || "").trim();
        let subject = subjectName
          ? subjects.find(x=>x.name.trim().toLocaleLowerCase("fa-IR")===subjectName.toLocaleLowerCase("fa-IR"))
          : undefined;
        if (subjectName && !subject) {
          const subjectResponse = await fetch("/api/study/subjects",{
            method:"POST",headers:{"Content-Type":"application/json"},
            body:JSON.stringify({name:subjectName,description:"",teacher:"",color:"#B49A75",isActive:true})
          });
          const subjectData = await subjectResponse.json().catch(()=>({}));
          if (!subjectResponse.ok) { setNotice(subjectData.error||"ثبت درس جدید ناموفق بود."); return false; }
          const refreshed = await fetch("/api/study/subjects",{cache:"no-store"});
          const refreshedData = await refreshed.json().catch(()=>({}));
          const rows = Array.isArray(refreshedData.subjects) ? refreshedData.subjects : [];
          const match = rows.find((item:any)=>String(item.name||"").trim().toLocaleLowerCase("fa-IR")===subjectName.toLocaleLowerCase("fa-IR"));
          if (match) subject = {...match,name:String(match.name||subjectName)} as typeof subjects[number];
          if (!subject) { setNotice("درس ثبت شد، اما شناسهٔ آن دریافت نشد. دوباره تلاش کن."); return false; }
        }
        const response = await fetch("/api/study/sessions",{
          method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({planId:plan.id,subjectId:subject?.id||null,title:values.title.trim(),scheduledStart:startDate.toISOString(),scheduledEnd:endDate.toISOString(),notes:values.notes||""})
        });
        const data = await response.json().catch(()=>({}));
        if(!response.ok){setNotice(data.error||"ثبت جلسه ناموفق بود.");return false;}
        await refreshStudy();
        setNotice("جلسهٔ مطالعه در دیتابیس ثبت شد.");
      }
    });
  };

  const editStudySession = (session:StudySession) => {
    openDialog({
      title:"ویرایش جلسهٔ مطالعه",
      fields:[
        {key:"title",label:"عنوان جلسه",value:session.title,required:true},
        {key:"start",label:"زمان شروع",type:"datetime-local",value:localDateTimeValue(session.scheduledStart),required:true},
        {key:"end",label:"زمان پایان",type:"datetime-local",value:localDateTimeValue(session.scheduledEnd),required:true},
        {key:"notes",label:"توضیحات",type:"textarea",value:session.notes,required:false}
      ],
      confirmLabel:"ذخیره تغییرات",
      onSubmit:async values=>{
        const startDate=new Date(values.start), endDate=new Date(values.end);
        if(!values.title.trim()||Number.isNaN(startDate.getTime())||Number.isNaN(endDate.getTime())||endDate<=startDate){setNotice("عنوان و بازهٔ زمانی جلسه معتبر نیست.");return false;}
        const response=await fetch("/api/study/sessions",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:session.id,title:values.title.trim(),scheduledStart:startDate.toISOString(),scheduledEnd:endDate.toISOString(),notes:values.notes})});
        const data=await response.json().catch(()=>({}));
        if(!response.ok){setNotice(data.error||"ویرایش جلسه ناموفق بود.");return false;}
        await refreshStudy();setNotice("جلسه به‌روزرسانی شد.");
      }
    });
  };

  const changeStudySessionStatus = async (session:StudySession, status:string) => {
    const response=await fetch("/api/study/sessions",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:session.id,status})});
    const data=await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(data.error||"تغییر وضعیت جلسه ناموفق بود.");
    await refreshStudy();
    setNotice(status==="completed"?"جلسه به‌عنوان انجام‌شده ثبت شد.":"وضعیت جلسه به‌روزرسانی شد.");
  };

  const deleteStudySession = (session:StudySession) => askConfirm("حذف جلسهٔ مطالعه",`جلسهٔ «${session.title}» حذف شود؟`,async()=>{
    const response=await fetch(`/api/study/sessions?id=${encodeURIComponent(session.id)}`,{method:"DELETE"});
    const data=await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(data.error||"حذف جلسه ناموفق بود.");
    await refreshStudy();setNotice("جلسهٔ مطالعه حذف شد.");
  });

  const toggleTask = async (id: string) => {
    if (!studyReady) { setNotice("اتصال بخش درسی به دیتابیس هنوز آماده نیست."); return; }
    const task = tasks.find(item => item.id === id);
    if (!task) return;
    try {
      const response = await fetch("/api/study/tasks", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, done: !task.done })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "تغییر وضعیت تکلیف ناموفق بود.");
      setTasks(items => items.map(item => item.id === id ? data.task : item));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "خطا در تغییر وضعیت تکلیف.");
    }
  };

  const updateFlashcardBox = async (card: Flash, nextBox: number) => {
    if (!studyReady) { setNotice("اتصال بخش درسی به دیتابیس هنوز آماده نیست."); return; }
    try {
      const response = await fetch("/api/study/flashcards", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: card.id, box: nextBox })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "به‌روزرسانی سطح مرور ناموفق بود.");
      setFlashcards(items => items.map(item => item.id === card.id ? data.flashcard : item));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "خطا در به‌روزرسانی فلش‌کارت.");
    }
  };
  const deleteTx=async(id:string)=>{
    askConfirm("حذف تراکنش", "این تراکنش برای همیشه از دفتر مالی حذف می‌شود.", async()=>{
      try{const response=await fetch(`/api/finance/transactions?id=${encodeURIComponent(id)}`,{method:"DELETE"});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"حذف تراکنش ناموفق بود.");await refreshFinance();setNotice("تراکنش حذف شد.");}
      catch(error){setNotice(error instanceof Error?error.message:"خطا در حذف تراکنش.");}
    });
  };
  const pageTitle:Record<string,string>={dashboard:"داشبورد",finance:"مرکز مالی",transactions:"تراکنش‌ها",accounts:"حساب‌ها و بودجه",debts:"بدهی و طلب",reports:"گزارش‌ها",study:"مرکز مطالعه",exams:"برنامه امتحانی",studyplan:"برنامه مطالعاتی",tasks:"تکالیف و پروژه‌ها",flashcards:"فلش‌کارت و مرور",focus:"تمرکز و تایمر",grades:"نمرات و پیشرفت",calendar:"تقویم و برنامه‌ها",notes:"یادداشت‌ها",settings:"تنظیمات",help:"راهنما"};
  const openTx=(type:"income"|"expense"|"transfer")=>{if(!financeReady){setNotice("در حال دریافت اطلاعات مالی هستیم؛ چند لحظه بعد دوباره تلاش کن.");return;}if(!accounts.length){setNotice("برای ثبت تراکنش، ابتدا از بخش حساب‌ها یک حساب بساز.");setPage("accounts");return;}setTxType(type);setModal("tx");};

  const renderDashboard=()=>{
    const upcomingExams = exams
      .filter(item => item.date >= today)
      .sort((a,b) => a.date.localeCompare(b.date))
      .slice(0,4);
    const openTasks = tasks
      .filter(item => !item.done)
      .sort((a,b) => a.due.localeCompare(b.due))
      .slice(0,5);
    const overdueTasks = tasks.filter(item => !item.done && item.due < today);
    const todaySessions = studySessions
      .filter(item => item.scheduledStart && localDateKey(new Date(item.scheduledStart)) === today)
      .sort((a,b) => String(a.scheduledStart).localeCompare(String(b.scheduledStart)));
    const completedSessions = studySessions.filter(item => item.status === "completed").length;
    const plannedSessions = studySessions.length;
    const studyProgress = plannedSessions ? Math.round(completedSessions / plannedSessions * 100) : 0;
    const activePlans = studyPlans.slice(0,3).map(plan => {
      const planSessions = studySessions.filter(item => item.planId === plan.id);
      const done = planSessions.filter(item => item.status === "completed").length;
      return { ...plan, total: planSessions.length, done, progress: planSessions.length ? Math.round(done / planSessions.length * 100) : 0 };
    });
    const dateLabel = new Date().toLocaleDateString("fa-IR", { weekday:"long", year:"numeric", month:"long", day:"numeric" });

    return <>
      <section className="welcome">
        <div>
          <p className="eyebrow">فضای شخصی · نمای کلی</p>
          <h1>روزت بخیر <em></em></h1>
          <p>{dateLabel} · وضعیت مالی و برنامه‌های تحصیلی‌ات را یک‌جا ببین.</p>
        </div>
        <div className="actions">
          <button className="outline" onClick={()=>setPage("studyplan")}><ListChecks size={16}/> برنامهٔ مطالعه</button>
          <button className="primary" onClick={()=>openTx("expense")}><Plus size={17}/> ثبت تراکنش</button>
        </div>
      </section>

      <div className="stats">
        <Stat label="تراز ثبت‌شده" value={money(balance)} detail="موجودی اولیه + تراکنش‌های ثبت‌شده" icon={Wallet} tone="gold"/>
        <Stat label="درآمد ثبت‌شده" value={money(income)} detail="مجموع واریزی‌های ثبت‌شده" icon={ArrowDownLeft} tone="green"/>
        <Stat label="هزینه ثبت‌شده" value={money(expense)} detail="مجموع مخارج ثبت‌شده" icon={ArrowUpLeft} tone="rose"/>
        <Stat label="امتحان‌های پیش‌رو" value={String(exams.filter(item=>item.date>=today).length)} detail="امتحان‌های آینده" icon={GraduationCap} tone="blue"/>
      </div>

      <section className="panel">
        <div className="paneltitle">
          <div><h2>نمای تحصیلی</h2><p>خلاصهٔ وضعیت مطالعه و کارهای آموزشی</p></div>
          <button className="subtle" onClick={()=>setPage("study")}>مرکز مطالعه ←</button>
        </div>
        <div className="stats">
          <Stat label="جلسات امروز" value={String(todaySessions.length)} detail="جلسات زمان‌بندی‌شده برای امروز" icon={CalendarDays} tone="blue"/>
          <Stat label="تکالیف باقی‌مانده" value={String(tasks.filter(item=>!item.done).length)} detail={overdueTasks.length ? `${overdueTasks.length} مورد با مهلت گذشته` : "بدون تکلیف عقب‌افتاده"} icon={ClipboardList} tone="rose"/>
          <Stat label="جلسات تکمیل‌شده" value={String(completedSessions)} detail={`از ${plannedSessions} جلسهٔ ثبت‌شده`} icon={Check} tone="green"/>
          <Stat label="پیشرفت جلسات" value={`${studyProgress}٪`} detail="نسبت جلسات تکمیل‌شده" icon={Target} tone="gold"/>
        </div>
      </section>

      <div className="grid2">
        <section className="panel">
          <div className="paneltitle">
            <div><h2>امتحان‌های نزدیک</h2><p>نزدیک‌ترین موعدهای امتحانی</p></div>
            <button className="subtle" onClick={()=>setPage("exams")}>همه ←</button>
          </div>
          {upcomingExams.length ? upcomingExams.map(item=><div className="taskrow" key={item.id}>
            <div className="tasktext">
              <b>{item.subject} · {item.title}</b>
              <span>{new Date(item.date+"T12:00:00").toLocaleDateString("fa-IR",{weekday:"long",month:"long",day:"numeric"})}</span>
              {item.chapters&&<small>مباحث: {item.chapters}</small>}
            </div>
            <span className="pill">{item.hours} ساعت</span>
          </div>) : <Empty title="امتحان پیش‌رو نداری" desc="امتحان بعدی را ثبت کن تا اینجا نمایش داده شود." action={<button className="primary small" onClick={()=>setModal("exam")}><Plus size={14}/> افزودن امتحان</button>}/>}
        </section>

        <section className="panel">
          <div className="paneltitle">
            <div><h2>تکالیف و پروژه‌ها</h2><p>کارهایی که هنوز انجام نشده‌اند</p></div>
            <button className="subtle" onClick={()=>setPage("tasks")}>همه ←</button>
          </div>
          {openTasks.length ? openTasks.map(item=><div className="taskrow" key={item.id}>
            <div className="tasktext">
              <b>{item.title}</b>
              <span>{item.subject} · {item.kind}</span>
              <small className={item.due<today?"expense":""}>{item.due<today?"مهلت گذشته":"مهلت"}: {new Date(item.due+"T12:00:00").toLocaleDateString("fa-IR",{month:"long",day:"numeric"})}</small>
            </div>
            <button className="outline small" onClick={()=>void toggleTask(item.id)}>انجام شد</button>
          </div>) : <Empty title="همهٔ کارها انجام شده‌اند" desc="در حال حاضر تکلیف بازی نداری." action={<button className="primary small" onClick={()=>setModal("task")}><Plus size={14}/> افزودن تکلیف</button>}/>}
        </section>
      </div>

      <div className="grid2">
        <section className="panel">
          <div className="paneltitle">
            <div><h2>جلسات مطالعهٔ امروز</h2><p>برنامهٔ زمانی امروزت</p></div>
            <button className="subtle" onClick={()=>setPage("studyplan")}>برنامه‌ها ←</button>
          </div>
          {todaySessions.length ? todaySessions.map(session=><div className="taskrow" key={session.id}>
            <div className="tasktext">
              <b>{session.title}</b>
              <span>{session.subjectTitle||"بدون درس مشخص"}</span>
              <small>{session.scheduledStart?new Date(session.scheduledStart).toLocaleTimeString("fa-IR",{hour:"2-digit",minute:"2-digit"}):""}{session.scheduledEnd?` تا ${new Date(session.scheduledEnd).toLocaleTimeString("fa-IR",{hour:"2-digit",minute:"2-digit"})}`:""}</small>
            </div>
            <span className="pill">{session.status==="completed"?"انجام‌شده":session.status==="in_progress"?"در حال انجام":"برنامه‌ریزی‌شده"}</span>
          </div>) : <Empty title="جلسه‌ای برای امروز نداری" desc="از برنامهٔ مطالعاتی یک جلسه به امروز اضافه کن." action={<button className="primary small" onClick={()=>setPage("studyplan")}>مشاهدهٔ برنامه‌ها</button>}/>}
        </section>

        <section className="panel">
          <div className="paneltitle">
            <div><h2>پیشرفت برنامه‌ها</h2><p>وضعیت جلسات در برنامه‌های مطالعاتی</p></div>
            <button className="subtle" onClick={()=>setPage("studyplan")}>مدیریت ←</button>
          </div>
          {activePlans.length ? activePlans.map(plan=><div className="planprogress" key={plan.id} style={{padding:"12px 0",borderBottom:"1px solid var(--line, #eee)"}}>
            <div style={{display:"flex",justifyContent:"space-between",gap:12,marginBottom:8}}>
              <b>{plan.title}</b><small>{plan.done} از {plan.total} جلسه · {plan.progress}٪</small>
            </div>
            <div style={{height:7,background:"var(--surface-2, #eee)",borderRadius:99,overflow:"hidden"}}>
              <div style={{height:"100%",width:`${plan.progress}%`,background:"var(--accent, #B49A75)",borderRadius:99,transition:"width .25s ease"}}/>
            </div>
          </div>) : <Empty title="برنامه‌ای ثبت نشده" desc="با ایجاد برنامهٔ مطالعاتی، پیشرفت آن را اینجا ببین." action={<button className="primary small" onClick={()=>setPage("studyplan")}>ایجاد برنامه</button>}/>}
        </section>
      </div>

      <div className="grid2">
        <section className="panel">
          <div className="paneltitle"><div><h2>شروع سریع</h2><p>عملیات پرکاربرد Aryon</p></div></div>
          <div className="quickactions">
            <button onClick={()=>openTx("expense")}><i className="rose"><ArrowUpLeft/></i><b>ثبت هزینه</b><small>ثبت پرداخت جدید</small></button>
            <button onClick={()=>openTx("income")}><i className="green"><ArrowDownLeft/></i><b>ثبت واریزی</b><small>ثبت دریافت جدید</small></button>
            <button onClick={()=>setModal("exam")}><i className="blue"><CalendarDays/></i><b>ثبت امتحان</b><small>تاریخ و مباحث</small></button>
            <button onClick={()=>setModal("task")}><i className="gold"><ListChecks/></i><b>افزودن تکلیف</b><small>کار و مهلت تحویل</small></button>
          </div>
        </section>
        <section className="panel">
          <div className="paneltitle"><div><h2>نمای کلی کارها</h2><p>خلاصهٔ وضعیت آموزشی</p></div><button className="subtle" onClick={()=>setPage("study")}>مرکز مطالعه</button></div>
          <div className="minirows"><div><span className="dot blueDot"/>درس‌های ثبت‌شده</div><b>{subjects.length} مورد</b></div>
          <div className="minirows"><div><span className="dot goldDot"/>امتحان‌های ثبت‌شده</div><b>{exams.length} مورد</b></div>
          <div className="minirows"><div><span className="dot greenDot"/>تکالیف انجام‌شده</div><b>{tasks.filter(item=>item.done).length} مورد</b></div>
          <div className="minirows"><div><span className="dot goldDot"/>تکالیف باز</div><b>{tasks.filter(item=>!item.done).length} مورد</b></div>
        </section>
      </div>

      <section className="panel">
        <div className="paneltitle"><div><h2>آخرین تراکنش‌ها</h2><p>ورودی‌ها و مخارج اخیر</p></div><button className="subtle" onClick={()=>setPage("transactions")}>همه تراکنش‌ها ←</button></div>
        <TransactionTable rows={tx.slice(0,5)} onDelete={deleteTx}/>
      </section>
    </>;
  };
  const renderFinance=()=> <><section className="welcome"><div><p className="eyebrow">مدیریت مالی</p><h1>مرکز مالی</h1><p>هر واریزی و هر هزینه را با جزئیات ثبت و پیگیری کن.</p></div><div className="actions"><button className="outline" onClick={()=>openTx("income")}><ArrowDownLeft size={16}/> ثبت واریزی</button><button className="outline" onClick={()=>openTx("transfer")}><RefreshCw size={16}/> انتقال بین حساب‌ها</button><button className="primary" onClick={()=>openTx("expense")}><Plus size={17}/> ثبت هزینه</button></div></section>
    <div className="stats"><Stat label="درآمدها" value={money(income)} detail="مجموع واریزی‌ها" icon={ArrowDownLeft} tone="green"/><Stat label="مخارج" value={money(expense)} detail="مجموع پرداخت‌ها" icon={ArrowUpLeft} tone="rose"/><Stat label="تراز ثبت‌ها" value={money(income-expense)} detail="درآمد منهای هزینه" icon={Activity} tone="gold"/><Stat label="تعداد ثبت‌ها" value={String(tx.length)} detail="تمام تراکنش‌ها" icon={Receipt} tone="blue"/></div>
    <div className="grid2"><section className="panel"><div className="paneltitle"><div><h2>ثبت سریع واریزی</h2><p>نام واریزکننده و بابت پرداخت را مشخص کن.</p></div></div><button className="bigaction greenAction" onClick={()=>openTx("income")}><Plus/> افزودن واریزی جدید</button><div className="hint">مثال: آتنا · بابت سهم خرید · ۵۰۰٬۰۰۰ تومان</div></section><section className="panel"><div className="paneltitle"><div><h2>ثبت سریع مخارج</h2><p>خرید، مبلغ، فروشگاه و دلیل هزینه را ثبت کن.</p></div></div><button className="bigaction roseAction" onClick={()=>openTx("expense")}><Plus/> افزودن هزینه جدید</button><div className="hint">مثال: خرید کتاب · کتاب‌فروشی · ۲۵۰٬۰۰۰ تومان</div></section></div>
    <section className="panel"><div className="paneltitle"><div><h2>دفتر مالی</h2><p>جزئیات کامل واریزی‌ها و مخارج</p></div><button className="subtle" onClick={()=>setPage("transactions")}>فیلتر و جست‌وجوی پیشرفته</button></div><TransactionTable rows={tx.slice(0,8)} onDelete={deleteTx}/></section>
  </>;

  const renderTransactions=()=> <><section className="welcome"><div><p className="eyebrow">مدیریت مالی / دفتر مالی</p><h1>تراکنش‌ها</h1><p>تمام دریافت‌ها، پرداخت‌ها و انتقال‌ها را جست‌وجو و مدیریت کن.</p></div><div className="actions"><button className="outline" onClick={()=>openTx("income")}>ثبت واریزی</button><button className="primary" onClick={()=>openTx("expense")}><Plus size={17}/> ثبت هزینه</button></div></section><section className="panel"><div className="toolbar"><label className="search"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="جست‌وجوی عنوان، شخص، علت یا دسته‌بندی"/></label><select value={period} onChange={e=>setPeriod(e.target.value)}><option>ماه جاری</option><option>همه زمان‌ها</option></select></div><TransactionTable rows={filteredTx} onDelete={deleteTx}/></section></>;

  const studyTileItems = [
    ["برنامه امتحانی","ثبت امتحان، مباحث، تاریخ و اولویت","exams",CalendarDays],
    ["برنامه مطالعاتی","ساخت برنامه بر اساس زمان آزاد و امتحانات","studyplan",ListChecks],
    ["تکالیف و پروژه‌ها","مهلت تحویل، وضعیت و درس مرتبط","tasks",ClipboardList],
    ["فلش‌کارت و مرور","مرور فعال و یادآوری مطالب","flashcards",Brain],
    ["تمرکز و تایمر","جلسه تمرکز و استراحت","focus",Timer],
    ["نمرات و پیشرفت","ثبت نمره و پیگیری روند یادگیری","grades",TrendingUp]
  ] as const;
  const renderStudy=()=> <><section className="welcome"><div><p className="eyebrow">مدیریت یادگیری</p><h1>مرکز مطالعه</h1><p>از برنامهٔ امتحانات تا مرور، تمرکز و ارزیابی پیشرفت؛ همه در یک فضای منظم.</p></div><button className="primary" onClick={()=>setModal("exam")}><Plus size={17}/> ثبت امتحان</button></section><div className="stats"><Stat label="درس‌های من" value={String(subjects.length)} detail="درس‌های فعال" icon={BookOpen} tone="gold"/><Stat label="امتحان‌های آینده" value={String(exams.length)} detail="امتحان‌های ثبت‌شده" icon={CalendarDays} tone="blue"/><Stat label="تکالیف باز" value={String(tasks.filter(t=>!t.done).length)} detail="نیازمند انجام" icon={ClipboardList} tone="rose"/><Stat label="تکمیل تکالیف" value={String(tasks.filter(t=>t.done).length)} detail="انجام‌شده" icon={Check} tone="green"/></div><div className="studytiles">{studyTileItems.map(([title,desc,id,Icon])=><button className="studyTile" key={id} onClick={()=>setPage(id)}><i><Icon size={22}/></i><b>{title}</b><span>{desc}</span><em>ورود به بخش ←</em></button>)}</div><section className="panel"><div className="paneltitle"><div><h2>درس‌های من</h2><p>درس‌ها را اضافه کن تا در امتحان‌ها و تکالیف انتخاب شوند.</p></div><button className="primary small" onClick={()=>setModal("subject")}><Plus size={15}/> افزودن درس</button></div><div className="subjectlist">{subjects.map(s=><div className="subject" key={s.id}><i style={{background:s.color}}/><b>{s.name}</b><span>{s.teacher||"بدون نام دبیر"}</span><button onClick={()=>askConfirm("حذف درس",`درس «${s.name}» از فهرست فعال خارج شود؟`,async()=>{const response=await fetch(`/api/study/subjects?id=${encodeURIComponent(s.id)}`,{method:"DELETE"});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"حذف درس ناموفق بود.");await refreshStudy();setNotice("درس از فهرست فعال خارج شد.");})} aria-label="حذف درس"><Trash2 size={15}/></button></div>)}</div></section></>;

  const renderExams=()=> <><section className="welcome"><div><p className="eyebrow">مرکز مطالعه / ارزیابی</p><h1>برنامه امتحانی</h1><p>تاریخ امتحان، درس، فصل‌ها و میزان آمادگی را ثبت کن.</p></div><button className="primary" onClick={()=>setModal("exam")}><Plus size={17}/> افزودن امتحان</button></section><div className="stats"><Stat label="امتحان‌های ثبت‌شده" value={String(exams.length)} detail="در تقویم امتحانی" icon={CalendarDays} tone="blue"/><Stat label="تکالیف باز" value={String(tasks.filter(t=>!t.done).length)} detail="کارهای باقی‌مانده" icon={ClipboardList} tone="rose"/></div><section className="panel"><div className="paneltitle"><div><h2>فهرست امتحانات</h2><p>با نزدیک شدن تاریخ، اولویت مرور را بالاتر ببر.</p></div></div>{exams.length? <div className="examlist">{exams.slice().sort((a,b)=>a.date.localeCompare(b.date)).map(e=><div className="examrow" key={e.id}><div className="datebox"><b>{new Date(e.date+"T12:00:00").toLocaleDateString("fa-IR",{day:"numeric"})}</b><small>{new Date(e.date+"T12:00:00").toLocaleDateString("fa-IR",{month:"long"})}</small></div><div className="examinfo"><b>{e.subject} · {e.title}</b><span>مباحث: {e.chapters||"ثبت نشده"} · دشواری: {e.difficulty}</span></div><span className="pill">{e.hours} ساعت هدف</span><button className="icondelete" onClick={()=>askConfirm("حذف امتحان","این امتحان از برنامهٔ امتحانی حذف شود؟",async()=>{const response=await fetch(`/api/study/exams?id=${encodeURIComponent(e.id)}`,{method:"DELETE"});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"حذف امتحان ناموفق بود.");await refreshStudy();setNotice("امتحان حذف شد.");})}><Trash2 size={16}/></button></div>)}</div>:<Empty title="هنوز امتحانی ثبت نشده" desc="اولین امتحانت را اضافه کن تا برنامه‌ریزی را شروع کنیم." action={<button className="primary small" onClick={()=>setModal("exam")}><Plus size={15}/> افزودن امتحان</button>}/>}</section></>;

  const renderStudyPlan=()=> <>
    <section className="welcome">
      <div><p className="eyebrow">مرکز مطالعه / برنامه‌ریزی</p><h1>برنامه‌های مطالعاتی</h1><p>برنامه بساز، جلسات مطالعه را زمان‌بندی کن و روند انجام آن‌ها را پیگیری کن.</p></div>
      <button className="primary" onClick={createStudyPlan}><Plus size={17}/> ایجاد برنامه</button>
    </section>
    <div className="stats">
      <Stat label="برنامه‌ها" value={String(studyPlans.length)} detail="برنامه‌های ثبت‌شده" icon={ListChecks} tone="gold"/>
      <Stat label="کل جلسات" value={String(studySessions.length)} detail="جلسات برنامه‌ریزی‌شده" icon={CalendarDays} tone="blue"/>
      <Stat label="جلسات انجام‌شده" value={String(studySessions.filter(x=>x.status==="completed").length)} detail="تکمیل‌شده" icon={Check} tone="green"/>
      <Stat label="جلسات باقی‌مانده" value={String(studySessions.filter(x=>x.status==="planned"||x.status==="in_progress").length)} detail="در انتظار انجام" icon={Timer} tone="rose"/>
    </div>
    <section className="panel">
      <div className="paneltitle"><div><h2>برنامه‌های من</h2><p>هر برنامه می‌تواند چندین جلسهٔ مطالعه داشته باشد.</p></div></div>
      {studyPlans.length ? <div className="tasklist">{studyPlans.map(plan=>{
        const sessions=studySessions.filter(x=>x.planId===plan.id);
        return <div className="panel" key={plan.id} style={{marginBottom:14}}>
          <div className="paneltitle"><div><h2>{plan.title}</h2><p>{new Date(plan.planStart+"T12:00:00").toLocaleDateString("fa-IR")} تا {new Date(plan.planEnd+"T12:00:00").toLocaleDateString("fa-IR")} · {sessions.length} جلسه</p></div><button className="primary small" onClick={()=>addStudySession(plan)}><Plus size={14}/> افزودن جلسه</button></div>
          {sessions.length ? <div className="tasklist">{sessions.map(session=><div className="taskrow" key={session.id}>
            <div className="tasktext"><b>{session.title}</b><span>{session.subjectTitle||"بدون درس مشخص"} · {session.scheduledStart?new Date(session.scheduledStart).toLocaleString("fa-IR",{dateStyle:"medium",timeStyle:"short"}):"زمان شروع مشخص نشده"}{session.scheduledEnd?` تا ${new Date(session.scheduledEnd).toLocaleTimeString("fa-IR",{hour:"2-digit",minute:"2-digit"})}`:""}</span><span>{session.status==="completed"?"انجام‌شده":session.status==="in_progress"?"در حال انجام":session.status==="cancelled"?"لغوشده":"برنامه‌ریزی‌شده"}{session.actualMinutes?` · ${session.actualMinutes} دقیقه مطالعه`:""}</span>{session.notes&&<p className="bodycopy">{session.notes}</p>}</div>
            <button className="icondelete" title="ویرایش جلسه" onClick={()=>editStudySession(session)}><Pencil size={14}/></button>
            {session.status!=="completed"&&<button className="outline small" onClick={()=>void changeStudySessionStatus(session,"completed").catch(e=>setNotice(e instanceof Error?e.message:"خطا در تغییر وضعیت."))}>تکمیل</button>}
            <button className="icondelete" title="حذف جلسه" onClick={()=>deleteStudySession(session)}><Trash2 size={15}/></button>
          </div>)}</div> : <Empty title="هنوز جلسه‌ای ثبت نشده" desc="برای این برنامه، اولین جلسهٔ مطالعه را اضافه کن."/>}
        </div>;
      })}</div> : <Empty title="هنوز برنامه‌ای نداری" desc="با ایجاد اولین برنامه می‌توانی جلسات مطالعه را به آن اضافه کنی." action={<button className="primary small" onClick={createStudyPlan}><Plus size={15}/> ایجاد برنامهٔ اول</button>}/>}
    </section>
    <section className="panel"><div className="paneltitle"><div><h2>آمادگی برای دستیار هوشمند</h2><p>ساختار اطلاعاتی برنامه‌ریزی آمادهٔ توسعهٔ بعدی است.</p></div><i className="aiicon"><Brain size={19}/></i></div><p className="bodycopy">در این نسخه، برنامه‌ها و جلسات به‌صورت دستی مدیریت می‌شوند. در مرحلهٔ بعد می‌توانیم هوش مصنوعی را به اطلاعات امتحان‌ها، درس‌ها، زمان آزاد و سابقهٔ جلسات متصل کنیم تا پیشنهاد برنامه تولید کند؛ هیچ برنامه‌ای بدون تأیید کاربر ثبت یا تغییر نخواهد کرد.</p></section>
  </>;

  const renderTasks=()=> <><section className="welcome"><div><p className="eyebrow">مرکز مطالعه / پیگیری</p><h1>تکالیف و پروژه‌ها</h1><p>کارها را بر اساس درس و مهلت تحویل پیگیری کن.</p></div><button className="primary" onClick={()=>setModal("task")}><Plus size={17}/> افزودن کار</button></section><section className="panel"><div className="paneltitle"><div><h2>فهرست کارها</h2><p>برای تغییر وضعیت روی مربع کنار هر کار بزن.</p></div><span className="pill">{tasks.filter(t=>!t.done).length} باقی‌مانده</span></div>{tasks.length?<div className="tasklist">{tasks.map(t=><div className={`taskrow ${t.done?"completed":""}`} key={t.id}><button className="taskcheck" onClick={()=>toggleTask(t.id)}>{t.done&&<Check size={14}/>}</button><div className="tasktext"><b>{t.title}</b><span>{t.subject} · {t.kind} · موعد {new Date(t.due+"T12:00:00").toLocaleDateString("fa-IR")}</span></div><button className="icondelete" onClick={()=>askConfirm("حذف تکلیف","این تکلیف از فهرست حذف شود؟",async()=>{const response=await fetch(`/api/study/tasks?id=${encodeURIComponent(t.id)}`,{method:"DELETE"});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"حذف تکلیف ناموفق بود.");await refreshStudy();setNotice("تکلیف حذف شد.");})}><Trash2 size={16}/></button></div>)}</div>:<Empty title="فهرست خالی است" desc="تکلیف یا پروژهٔ جدیدی اضافه کن."/>}</section></>;

  const renderFlashcards=()=> <><section className="welcome"><div><p className="eyebrow">مرکز مطالعه / یادگیری فعال</p><h1>فلش‌کارت و مرور</h1><p>{flashcards.length} کارت ذخیره‌شده · مرور فعال و ثبت میزان تسلط</p></div><button className="primary" onClick={()=>openDialog({title:"افزودن فلش‌کارت",description:"یک پرسش و پاسخ کوتاه برای مرور فعال بساز.",fields:[{key:"subject",label:"درس یا دسته",value:"فیزیک",required:true},{key:"front",label:"پرسش کارت",type:"textarea",placeholder:"سؤال را بنویس…",required:true},{key:"back",label:"پاسخ کارت",type:"textarea",placeholder:"پاسخ را بنویس…",required:true}],confirmLabel:"ذخیره فلش‌کارت",onSubmit:async v=>{if(!studyReady){setNotice("اتصال بخش درسی به دیتابیس هنوز آماده نیست.");return false;}const response=await fetch("/api/study/flashcards",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({subject:v.subject.trim(),front:v.front.trim(),back:v.back.trim(),box:0})});const data=await response.json().catch(()=>({}));if(!response.ok){setNotice(data.error||"ثبت فلش‌کارت ناموفق بود.");return false;}await refreshStudy();setNotice("فلش‌کارت در دیتابیس ذخیره شد.");}})}><Plus size={17}/> افزودن فلش‌کارت</button></section><div className="stats"><Stat label="کل کارت‌ها" value={String(flashcards.length)} detail="در مجموعه‌ها" icon={Brain} tone="blue"/><Stat label="نیازمند مرور" value={String(flashcards.filter(c=>c.box<2).length)} detail="تسلط تثبیت نشده" icon={RefreshCw} tone="rose"/><Stat label="مسلط‌شده‌ها" value={String(flashcards.filter(c=>c.box>=2).length)} detail="سطح مرور ۳ به بالا" icon={Check} tone="green"/><Stat label="درس‌ها" value={String(new Set(flashcards.map(c=>c.subject)).size)} detail="دسته‌های فعال" icon={BookOpen} tone="gold"/></div><section className="panel flashpanel">{flashcards.length?<><button type="button" className="flashcard" aria-label="نمایش روی دیگر فلش‌کارت" onClick={()=>setFlashFront(v=>!v)}><small>{flashFront?`پرسش · ${flashcards[activeFlash]?.subject||""}`:"پاسخ"}</small><h2>{flashFront?flashcards[activeFlash]?.front:flashcards[activeFlash]?.back}</h2><span>برای برگرداندن کارت کلیک کن</span></button><div className="flashactions"><button className="outline" onClick={()=>{const card=flashcards[activeFlash];if(card)void updateFlashcardBox(card,Math.max(0,card.box-1));}}>نیاز به مرور بیشتر</button><button className="primary" onClick={()=>{const card=flashcards[activeFlash];if(card)void updateFlashcardBox(card,Math.min(5,card.box+1));}}>بلدم ✓</button></div><div className="actions center" style={{marginTop:12}}><button className="outline" onClick={()=>{setActiveFlash(v=>(v-1+flashcards.length)%flashcards.length);setFlashFront(true)}}>قبلی</button><span className="pill">{activeFlash+1} از {flashcards.length}</span><button className="outline" onClick={()=>{setActiveFlash(v=>(v+1)%flashcards.length);setFlashFront(true)}}>بعدی</button></div><div className="tasklist" style={{marginTop:18}}>{flashcards.map(c=><div className="taskrow" key={c.id}><div className="tasktext"><b>{c.front}</b><span>{c.subject} · سطح تسلط {c.box+1} از ۶</span></div><button className="icondelete" title="ویرایش" onClick={()=>openDialog({title:"ویرایش فلش‌کارت",fields:[{key:"front",label:"پرسش",type:"textarea",value:c.front},{key:"back",label:"پاسخ",type:"textarea",value:c.back}],confirmLabel:"ذخیره تغییرات",onSubmit:async v=>{if(!studyReady){setNotice("اتصال بخش درسی به دیتابیس هنوز آماده نیست.");return false;}const response=await fetch("/api/study/flashcards",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:c.id,front:v.front.trim(),back:v.back.trim()})});const data=await response.json().catch(()=>({}));if(!response.ok){setNotice(data.error||"ویرایش فلش‌کارت ناموفق بود.");return false;}await refreshStudy();setNotice("فلش‌کارت ویرایش شد.");}})}><Pencil size={14}/></button><button className="icondelete" title="حذف" onClick={()=>askConfirm("حذف فلش‌کارت", "این کارت از مجموعهٔ مرور حذف شود؟",async()=>{const response=await fetch(`/api/study/flashcards?id=${encodeURIComponent(c.id)}`,{method:"DELETE"});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"حذف فلش‌کارت ناموفق بود.");await refreshStudy();setNotice("فلش‌کارت حذف شد.");})}><Trash2 size={15}/></button></div>)}</div></>:<Empty title="هنوز کارتی نداری" desc="اولین فلش‌کارتت را بساز و مرور را شروع کن."/>}</section></>;

  const renderFocus=()=> <><section className="welcome"><div><p className="eyebrow">مرکز مطالعه / تمرکز</p><h1>تایمر تمرکز</h1><p>یک بازهٔ کوتاه انتخاب کن و فقط روی یک کار تمرکز کن.</p></div></section><section className="panel focuspanel"><div className="timer">{String(Math.floor(seconds/60)).padStart(2,"0")}:{String(seconds%60).padStart(2,"0")}</div><p>جلسهٔ تمرکز</p><div className="timerpresets">{[15,25,45,60].map(n=><button className={focusMinutes===n?"chosen":""} key={n} onClick={()=>{setRunning(false);setFocusMinutes(n);setSeconds(n*60);}}>{n} دقیقه</button>)}</div><div className="actions center"><button className="primary" onClick={()=>setRunning(v=>!v)}>{running?"توقف موقت":"شروع تمرکز"}</button><button className="outline" onClick={()=>{setRunning(false);setSeconds(focusMinutes*60);}}>بازنشانی</button></div></section></>;

  const renderAccounts=()=> <><section className="welcome"><div><p className="eyebrow">مدیریت مالی / دارایی</p><h1>حساب‌ها و بودجه</h1><p>موجودی حساب‌ها و سقف هزینهٔ دسته‌ها را مدیریت کن.</p></div><div className="actions"><button className="outline" onClick={()=>openDialog({title:"افزودن بودجه ماهانه",description:"برای یک دسته، سقف هزینهٔ ماه جاری را تعیین کن.",fields:[{key:"category",label:"دسته‌بندی",type:"select",value:"خوراک و خرید",options:["خوراک و خرید","آموزش","حمل‌ونقل","قبوض و خدمات","درآمد کاری","هدیه و کمک","سایر"]},{key:"limit",label:"سقف بودجه (تومان)",type:"number",value:"1000000",min:1}],confirmLabel:"ثبت بودجه",onSubmit: async v => {
  const limit = Number(v.limit);

  if (!Number.isSafeInteger(limit) || limit < 1) {
    setNotice("سقف بودجه باید عدد صحیح و مثبت باشد.");
    return false;
  }

  try {
    const response = await fetch("/api/finance/budgets", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        category: v.category,
        limit,
        month: localMonthKey()
      })
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.error || "ثبت بودجه ناموفق بود.");
    }

    await refreshBudgets();
    setNotice("بودجه در دیتابیس ثبت شد.");

  } catch (error) {
    setNotice(
      error instanceof Error ? error.message : "خطا در ثبت بودجه."
    );
    return false;
  }
}})}>افزودن بودجه</button><button className="primary" onClick={()=>openDialog({title:"افزودن حساب جدید",description:"حساب بانکی، کیف پول نقدی یا هر محل نگهداری پول را ثبت کن.",fields:[{key:"name",label:"نام حساب",placeholder:"مثلاً کیف پول",required:true},{key:"openingBalance",label:"موجودی اولیه (تومان)",type:"number",value:"0",min:0}],confirmLabel:"ایجاد حساب",onSubmit:async v=>{const openingBalance=Number(v.openingBalance);if(!Number.isSafeInteger(openingBalance)||openingBalance<0){setNotice("موجودی اولیه باید عدد صحیح و غیرمنفی باشد.");return false;}try{const response=await fetch("/api/finance/accounts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:v.name.trim(),kind:"شخصی",openingBalance})});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"ساخت حساب ناموفق بود.");await refreshFinance();setFinanceReady(true);setNotice("حساب در دیتابیس ساخته شد.");}catch(error){setNotice(error instanceof Error?error.message:"خطا در ساخت حساب.");return false;}}})}><Plus size={16}/> افزودن حساب</button></div></section><div className="stats"><Stat label="تعداد حساب‌ها" value={String(accounts.length)} detail="حساب‌های ثبت‌شده" icon={Wallet} tone="blue"/><Stat label="موجودی فعلی حساب‌ها" value={money(accountBalances.reduce((a,x)=>a+x.currentBalance,0))} detail="موجودی اولیه به‌علاوهٔ تراکنش‌ها" icon={CreditCard} tone="green"/><Stat label="بودجه‌های فعال" value={String(budgets.length)} detail="سقف‌های ثبت‌شده" icon={Target} tone="gold"/><Stat label="تراکنش‌ها" value={String(tx.length)} detail="دفتر مالی" icon={Receipt} tone="rose"/></div><section className="panel"><div className="paneltitle"><div><h2>حساب‌های من</h2><p>موجودی فعلی از موجودی اولیه و تراکنش‌های همان حساب محاسبه می‌شود.</p></div></div><div className="tasklist">{accountBalances.map(a=><div className="taskrow" key={a.id}><div className="tasktext"><b>{a.name}</b><span>{a.kind} · موجودی اولیه {money(a.balance)}</span></div><strong>{money(a.currentBalance)}</strong><button className="icondelete" onClick={async()=>{if(tx.some(t=>t.account===a.name||t.destinationAccount===a.name)){setNotice("این حساب تراکنش دارد؛ ابتدا تراکنش‌های مرتبط را حذف کن.");return;}if(accounts.length<=1){setNotice("حداقل یک حساب باید باقی بماند.");return;}askConfirm("حذف حساب",`حساب «${a.name}» حذف شود؟`,async()=>{try{const response=await fetch(`/api/finance/accounts?id=${encodeURIComponent(a.id)}`,{method:"DELETE"});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"حذف حساب ناموفق بود.");await refreshFinance();setNotice("حساب حذف شد.");}catch(error){setNotice(error instanceof Error?error.message:"خطا در حذف حساب.");}});}} aria-label="حذف حساب"><Trash2 size={15}/></button></div>)}</div></section><section className="panel"><div className="paneltitle"><div><h2>بودجه‌بندی ماهانه</h2><p>مصرف هر دسته از هزینه‌ها در ماه جاری.</p></div></div>{budgets.length?budgets.map(b=>{const spent = Number(b.spent || 0);const pct=b.limit>0?Math.min(100,spent/b.limit*100):0;return <div className="budgetrow" key={b.id}><div className="minirows"><b>{b.category}</b><span>{money(spent)} از {money(b.limit)}</span></div><div className="progress"><i style={{width:pct+"%"}}/></div><button
  className="icondelete"
  onClick={() => askConfirm(
    "حذف بودجه",
    `بودجهٔ «${b.category}» حذف شود؟`,
    async () => {
      try {
        const response = await fetch(
          `/api/finance/budgets?id=${encodeURIComponent(b.id)}`,
          { method: "DELETE" }
        );

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(data.error || "حذف بودجه ناموفق بود.");
        }

        await refreshBudgets();
        setNotice("بودجه حذف شد.");
      } catch (error) {
        setNotice(
          error instanceof Error ? error.message : "خطا در حذف بودجه."
        );
      }
    }
  )}
>
  <Trash2 size={14}/>
</button></div>}):<Empty title="بودجه‌ای ثبت نشده" desc="برای کنترل مخارج، اولین سقف بودجه را اضافه کن."/>}</section></>;



const renderDebts = () => <><section className="welcome"><div><p className="eyebrow">مدیریت مالی / تعهدات</p><h1>بدهی و طلب</h1><p>مبالغی را که باید پرداخت یا دریافت کنی ثبت و پیگیری کن.</p></div><button className="primary" onClick={() => openDialog({title:"ثبت بدهی یا طلب",description:"اطلاعات تعهد مالی را وارد کن.",fields:[{key:"person",label:"نام شخص",required:true},{key:"amount",label:"مبلغ (تومان)",type:"number",min:1,required:true},{key:"direction",label:"نوع",type:"select",value:"طلب",options:["طلب","بدهی"]},{key:"due",label:"سررسید",type:"date",value:today},{key:"note",label:"توضیحات",type:"textarea",required:false}],confirmLabel:"ثبت مورد",onSubmit:async v=>{const amount=Number(v.amount);if(!validAmount(amount)){setNotice("مبلغ باید عدد صحیح و مثبت باشد.");return false;}try{const response=await fetch("/api/finance/debts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({person:v.person.trim(),amount,direction:v.direction==="بدهی"?"owed":"receivable",due:v.due||today,note:v.note||""})});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"ثبت مورد ناموفق بود.");await refreshDebts();setNotice("مورد در دیتابیس ثبت شد.");}catch(error){setNotice(error instanceof Error?error.message:"خطا در ثبت مورد.");return false;}}})}><Plus size={16}/> ثبت بدهی یا طلب</button></section><div className="stats"><Stat label="بدهی باقی‌مانده" value={money(debts.filter(d=>d.direction==="owed").reduce((a,d)=>a+d.amount-d.paid,0))} detail="مبلغی که باید بپردازی" icon={ArrowUpLeft} tone="rose"/><Stat label="طلب باقی‌مانده" value={money(debts.filter(d=>d.direction==="receivable").reduce((a,d)=>a+d.amount-d.paid,0))} detail="مبلغی که باید دریافت کنی" icon={ArrowDownLeft} tone="green"/></div><section className="panel"><div className="paneltitle"><div><h2>فهرست تعهدات</h2><p>برای ثبت تسویهٔ جزئی از دکمهٔ تسویه استفاده کن.</p></div></div>{debts.length?<div className="tasklist">{debts.map(d=><div className="taskrow" key={d.id}><div className="tasktext"><b>{d.person} · {d.direction==="owed"?"بدهی":"طلب"}</b><span>سررسید {d.due} · {d.note||"بدون توضیح"}</span><span>باقی‌مانده: {money(d.amount-d.paid)} از {money(d.amount)}</span></div><button className="outline small" onClick={()=>openDialog({title:"ثبت تسویه",description:`ماندهٔ فعلی: ${money(d.amount-d.paid)}`,fields:[{key:"amount",label:"مبلغ تسویه (تومان)",type:"number",value:String(d.amount-d.paid),min:1}],confirmLabel:"ثبت تسویه",onSubmit:async v=>{const payment=Number(v.amount);if(!validAmount(payment)||payment>d.amount-d.paid){setNotice("مبلغ تسویه معتبر نیست یا از مانده بیشتر است.");return false;}try{const response=await fetch("/api/finance/debts",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:d.id,amount:payment})});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"ثبت تسویه ناموفق بود.");await refreshDebts();setNotice("تسویه در دیتابیس ثبت شد.");}catch(error){setNotice(error instanceof Error?error.message:"خطا در ثبت تسویه.");return false;}}})}>تسویه</button><button className="icondelete" onClick={()=>askConfirm("حذف بدهی یا طلب",`مورد «${d.person}» حذف شود؟`,async()=>{try{const response=await fetch(`/api/finance/debts?id=${encodeURIComponent(d.id)}`,{method:"DELETE"});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"حذف مورد ناموفق بود.");await refreshDebts();setNotice("مورد حذف شد.");}catch(error){setNotice(error instanceof Error?error.message:"خطا در حذف مورد.");}})}><Trash2 size={15}/></button></div>)}</div>:<Empty title="بدهی یا طلبی ثبت نشده" desc="با ثبت اولین مورد، وضعیت تعهداتت را پیگیری کن."/>}</section></>;

  const renderReports=()=> <><section className="welcome"><div><p className="eyebrow">مدیریت مالی / تحلیل</p><h1>گزارش‌های مالی</h1><p>خلاصهٔ درآمد، هزینه و دسته‌بندی مخارج ثبت‌شده.</p></div><button className="outline" onClick={()=>{const rows=[["نوع","عنوان","شخص","دسته","تاریخ","مبلغ"],...tx.map(t=>[t.type,t.title,t.person,t.category,t.date,String(t.amount)])];const csv="\uFEFF"+rows.map(r=>r.map(v=>'"'+String(v??"").replaceAll('"','""')+'"').join(",")).join("\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));a.download="aryon-finance.csv";a.click();window.setTimeout(()=>URL.revokeObjectURL(a.href),1000);}}> <Download size={16}/> خروجی CSV</button></section><div className="stats"><Stat label="کل درآمد" value={money(income)} detail="همهٔ واریزی‌ها" icon={ArrowDownLeft} tone="green"/><Stat label="کل هزینه" value={money(expense)} detail="همهٔ پرداخت‌ها" icon={ArrowUpLeft} tone="rose"/><Stat label="خالص جریان ثبت‌شده" value={money(income-expense)} detail="درآمد منهای هزینه" icon={Activity} tone="blue"/></div><section className="panel"><div className="paneltitle"><div><h2>هزینه بر اساس دسته</h2><p>محاسبه بر اساس تراکنش‌های ثبت‌شده.</p></div></div>{Array.from(new Set(tx.filter(t=>t.type==="expense").map(t=>t.category))).map(cat=>{const total=tx.filter(t=>t.type==="expense"&&t.category===cat).reduce((a,t)=>a+t.amount,0);const pct=expense?total/expense*100:0;return <div className="budgetrow" key={cat}><div className="minirows"><b>{cat}</b><span>{money(total)} · {pct.toFixed(1)}٪</span></div><div className="progress"><i style={{width:pct+"%"}}/></div></div>})}{!expense&&<Empty title="دادهٔ کافی وجود ندارد" desc="پس از ثبت هزینه، تحلیل دسته‌بندی نمایش داده می‌شود."/>}</section><section className="panel"><div className="paneltitle"><div><h2>آخرین تراکنش‌ها</h2></div></div><TransactionTable rows={tx.slice(0,10)} onDelete={deleteTx}/></section></>;

  const renderGrades=()=> <><section className="welcome"><div><p className="eyebrow">مرکز مطالعه / ارزیابی</p><h1>نمرات و پیشرفت</h1><p>نمره‌ها را ثبت کن و میانگین هر درس را ببین.</p></div><button className="primary" onClick={()=>openDialog({title:"ثبت نمره",fields:[{key:"subject",label:"درس",type:subjects.length?"select":"text",value:subjects[0]?.name||"",options:subjects.map(x=>x.name),placeholder:"نام درس را وارد کن"},{key:"title",label:"عنوان آزمون",value:"آزمون کلاسی"},{key:"score",label:"نمرهٔ کسب‌شده",type:"number",value:"18",min:0},{key:"total",label:"نمرهٔ کل",type:"number",value:"20",min:1}],confirmLabel:"ثبت نمره",onSubmit:async v=>{if(!studyReady){setNotice("اتصال بخش درسی به دیتابیس هنوز آماده نیست.");return false;}const score=Number(v.score),total=Number(v.total);if(!Number.isFinite(score)||!Number.isFinite(total)||total<=0||score<0||score>total){setNotice("نمرهٔ واردشده معتبر نیست.");return false;}const response=await fetch("/api/study/grades",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({subject:v.subject,title:v.title,score,total,date:today,note:""})});const data=await response.json().catch(()=>({}));if(!response.ok){setNotice(data.error||"ثبت نمره ناموفق بود.");return false;}await refreshStudy();setNotice("نمره در دیتابیس ثبت شد.");}})}><Plus size={16}/> ثبت نمره</button></section><div className="stats"><Stat label="تعداد ارزیابی‌ها" value={String(grades.length)} detail="نمرات ثبت‌شده" icon={ClipboardList} tone="blue"/><Stat label="میانگین کل" value={grades.length?(grades.reduce((a,g)=>a+g.score,0)/Math.max(1,grades.reduce((a,g)=>a+g.total,0))*20).toFixed(2)+" از ۲۰":"—"} detail="میانگین تبدیل‌شده به ۲۰" icon={Target} tone="green"/></div><section className="panel"><div className="paneltitle"><div><h2>عملکرد درس‌ها</h2><p>میانگین درصدی هر درس.</p></div></div>{Array.from(new Set(grades.map(g=>g.subject))).map(subject=>{const list=grades.filter(g=>g.subject===subject);const avg=list.reduce((a,g)=>a+g.score/g.total,0)/list.length*100;return <div className="budgetrow" key={subject}><div className="minirows"><b>{subject}</b><span>{avg.toFixed(1)}٪ · {list.length} ارزیابی</span></div><div className="progress"><i style={{width:avg+"%"}}/></div></div>})}{!grades.length&&<Empty title="هنوز نمره‌ای ثبت نشده" desc="اولین نمره را ثبت کن تا روند پیشرفت نمایش داده شود."/>}</section><section className="panel"><div className="paneltitle"><div><h2>دفتر نمرات</h2></div></div>{grades.map(g=><div className="taskrow" key={g.id}><div className="tasktext"><b>{g.subject} · {g.title}</b><span>{g.date}</span></div><strong>{g.score} از {g.total}</strong><button className="icondelete" onClick={()=>askConfirm("حذف نمره","این نمره از دفتر ارزیابی حذف شود؟",async()=>{const response=await fetch(`/api/study/grades?id=${encodeURIComponent(g.id)}`,{method:"DELETE"});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"حذف نمره ناموفق بود.");await refreshStudy();setNotice("نمره حذف شد.");})}><Trash2 size={15}/></button></div>)}</section></>;

  const saveProfile=async(e:React.FormEvent<HTMLFormElement>)=>{e.preventDefault();if(!profileName.trim()){setNotice("نام نمایشی را وارد کن.");return;}if(newPassword&&newPassword!==confirmNewPassword){setNotice("تکرار رمز جدید مطابقت ندارد.");return;}if(newPassword&&newPassword.length<10){setNotice("رمز جدید باید حداقل ۱۰ کاراکتر باشد.");return;}setProfileBusy(true);try{const payload:Record<string,string>={displayName:profileName.trim()};if(newPassword){payload.currentPassword=currentPassword;payload.newPassword=newPassword;}const response=await fetch("/api/auth/profile",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});const data=await response.json().catch(()=>({}));if(!response.ok){setNotice(data.error||"ذخیره تغییرات ناموفق بود.");return;}setCurrentUser(data.user);setCurrentPassword("");setNewPassword("");setConfirmNewPassword("");setNotice("اطلاعات حساب با موفقیت به‌روزرسانی شد.");}catch{setNotice("ارتباط با سرور برقرار نشد.");}finally{setProfileBusy(false);}};
  const renderSettings=()=> <><section className="welcome"><div><p className="eyebrow">فضای شخصی / حساب کاربری</p><h1>فضای شخصی من</h1><p>اطلاعات حساب و امنیت ورودت را مدیریت کن.</p></div></section><section className="panel"><div className="paneltitle"><div><h2>اطلاعات حساب</h2><p>نام کاربری شناسه ثابت ورود توست؛ نام نمایشی قابل تغییر است.</p></div></div><form className="formgrid" onSubmit={saveProfile}><Field label="نام کاربری"><input value={currentUser?.username||""} readOnly /></Field><Field label="نام نمایشی"><input value={profileName} onChange={e=>setProfileName(e.target.value)} maxLength={60} required /></Field><div className="modalactions"><button className="primary" disabled={profileBusy}>{profileBusy?"در حال ذخیره…":"ذخیره نام نمایشی"}</button></div></form></section><section className="panel"><div className="paneltitle"><div><h2>تغییر رمز عبور</h2><p>برای تغییر رمز، رمز فعلی را هم وارد کن. رمز جدید حداقل ۱۰ کاراکتر باشد.</p></div></div><form className="formgrid" onSubmit={saveProfile}><Field label="رمز عبور فعلی"><input type="password" autoComplete="current-password" value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)} required /></Field><Field label="رمز عبور جدید"><input type="password" autoComplete="new-password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} minLength={10} required /></Field><Field label="تکرار رمز جدید"><input type="password" autoComplete="new-password" value={confirmNewPassword} onChange={e=>setConfirmNewPassword(e.target.value)} minLength={10} required /></Field><div className="modalactions"><button className="primary" disabled={profileBusy}>ذخیره رمز جدید</button></div></form></section><section className="panel"><div className="paneltitle"><div><h2>اعلان‌ها</h2><p>یادآوری امتحان‌ها و تکالیف موعد امروز، هنگام باز بودن سایت.</p></div></div><button className="primary" onClick={async()=>{if(!("Notification" in window)){setNotice("این مرورگر از اعلان پشتیبانی نمی‌کند.");return;}const permission=await Notification.requestPermission();setNotifications(permission==="granted");setNotice(permission==="granted"?"مجوز اعلان فعال شد.":"مجوز اعلان داده نشد.");}}>{notifications?"اعلان‌ها فعال‌اند":"فعال‌سازی اعلان‌ها"}</button><p className="hint">اعلان پس‌زمینه و زمان‌بندی در حالت بسته بودن سایت در این نسخه فعال نیست.</p></section><section className="panel"><div className="paneltitle"><div><h2>ذخیره‌سازی و پشتیبان‌گیری</h2><p>حساب‌ها، تراکنش‌ها، بودجه‌ها، بدهی‌ها، درس‌ها، امتحان‌ها، تکالیف، فلش‌کارت‌ها، نمرات و برنامهٔ مطالعاتی در دیتابیس و به‌صورت خصوصی برای هر حساب ذخیره می‌شوند. تنظیمات تایمر فعلاً فقط در مرورگر همین دستگاه نگهداری می‌شود.</p></div><button className="outline" onClick={()=>{const backup={app:"Aryon",schemaVersion:2,exportedAt:new Date().toISOString(),transactions:tx,exams,tasks,subjects,flashcards,grades,accounts,budgets,debts,notes,studyPlans,studySessions};const blob=new Blob([JSON.stringify(backup,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=`aryon-backup-${localDateKey()}.json`;a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);setNotice("فایل پشتیبان آماده شد؛ آن را در جای امن نگه دار.");}}><Download size={15}/> دریافت پشتیبان</button></div><p className="bodycopy">پاک کردن داده‌های مرورگر ممکن است تنظیمات تایمر را حذف کند؛ یادداشت‌ها و اطلاعات آموزشی و مالی در دیتابیس ذخیره می‌شوند. نسخهٔ قدیمی اطلاعات درسی در مرورگر دست‌نخورده باقی می‌ماند تا در صورت نیاز قابل بررسی باشد. فایل پشتیبان شامل اطلاعات مالی و شخصی است؛ آن را عمومی یا برای افراد ناشناس ارسال نکن. بازیابی پشتیبان در نسخهٔ بعدی اضافه می‌شود.</p></section></>;

  const renderCalendar=()=>{const events=[...exams.map(e=>({id:e.id,date:e.date,title:`امتحان · ${e.subject} · ${e.title}`,kind:"امتحان",done:false})),...tasks.map(t=>({id:t.id,date:t.due,title:`${t.kind} · ${t.subject} · ${t.title}`,kind:t.kind,done:t.done}))].filter(e=>e.date>=today).sort((a,b)=>a.date.localeCompare(b.date));return <><section className="welcome"><div><p className="eyebrow">زندگی روزمره</p><h1>تقویم و برنامه‌ها</h1><p>نمای یکپارچهٔ امتحان‌ها و موعد تکالیف آینده.</p></div><div className="actions"><button className="outline" onClick={()=>setModal("task")}><Plus size={15}/> افزودن کار</button><button className="primary" onClick={()=>setModal("exam")}><Plus size={15}/> افزودن امتحان</button></div></section><section className="panel"><div className="paneltitle"><div><h2>رویدادهای پیش‌رو</h2><p>رویدادها از برنامهٔ امتحانی و تکالیف خوانده می‌شوند.</p></div><span className="pill">{events.length} رویداد</span></div>{events.length?events.map(e=><div className="taskrow" key={`${e.kind}-${e.id}`}><div className="tasktext"><b>{e.title}</b><span>{new Date(e.date+"T12:00:00").toLocaleDateString("fa-IR",{weekday:"long",year:"numeric",month:"long",day:"numeric"})}</span></div><span className="pill">{e.done?"انجام‌شده":e.kind}</span></div>):<Empty title="رویداد آینده‌ای ثبت نشده" desc="از همین بخش امتحان یا تکلیف جدید اضافه کن."/>}</section></>};
  const renderNotes=()=> <><section className="welcome"><div><p className="eyebrow">زندگی روزمره</p><h1>یادداشت‌ها</h1><p>یادداشت‌های درسی و شخصی را در فضای خصوصی خود نگه دار.</p></div><button className="primary" onClick={()=>openDialog({title:"یادداشت جدید",fields:[{key:"title",label:"عنوان",required:true},{key:"body",label:"متن یادداشت",type:"textarea",required:true},{key:"tag",label:"برچسب",value:"عمومی",required:false}],confirmLabel:"ذخیره یادداشت",onSubmit:async v=>{if(!studyReady){setNotice("اتصال یادداشت‌ها به دیتابیس هنوز آماده نیست.");return false;}const response=await fetch("/api/study/notes",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({title:v.title.trim(),body:v.body,tag:v.tag||"عمومی"})});const data=await response.json().catch(()=>({}));if(!response.ok){setNotice(data.error||"ذخیره یادداشت ناموفق بود.");return false;}await refreshStudy();setNotice("یادداشت در دیتابیس ذخیره شد.");}})}><Plus size={16}/> یادداشت جدید</button></section><section className="panel"><div className="paneltitle"><div><h2>یادداشت‌های من</h2><p>{notes.length} یادداشت ذخیره‌شده</p></div></div>{notes.length?notes.map(n=><div className="taskrow" key={n.id}><div className="tasktext"><b>{n.title}</b><span>{n.tag} · {n.updatedAt?new Date(n.updatedAt).toLocaleDateString("fa-IR"):""}</span><p className="bodycopy">{n.body}</p></div><button className="icondelete" title="ویرایش" onClick={()=>openDialog({title:"ویرایش یادداشت",fields:[{key:"title",label:"عنوان",value:n.title},{key:"body",label:"متن",type:"textarea",value:n.body},{key:"tag",label:"برچسب",value:n.tag}],confirmLabel:"ذخیره تغییرات",onSubmit:async v=>{const response=await fetch("/api/study/notes",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:n.id,title:v.title.trim(),body:v.body,tag:v.tag||"عمومی"})});const data=await response.json().catch(()=>({}));if(!response.ok){setNotice(data.error||"ویرایش یادداشت ناموفق بود.");return false;}await refreshStudy();setNotice("یادداشت ویرایش شد.");}})}><Pencil size={14}/></button><button className="icondelete" title="حذف" onClick={()=>askConfirm("حذف یادداشت","این یادداشت برای همیشه حذف شود؟",async()=>{const response=await fetch(`/api/study/notes?id=${encodeURIComponent(n.id)}`,{method:"DELETE"});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"حذف یادداشت ناموفق بود.");await refreshStudy();setNotice("یادداشت حذف شد.");})}><Trash2 size={15}/></button></div>):<Empty title="هنوز یادداشتی نداری" desc="اولین یادداشت را ایجاد کن."/>}</section></>;
  const renderGeneric=(title:string,description:string)=> <><section className="welcome"><div><p className="eyebrow">ARYON</p><h1>{title}</h1><p>{description}</p></div></section><section className="panel"><Empty title="این بخش در حال آماده‌سازی است" desc="قابلیت‌های این بخش در به‌روزرسانی‌های بعدی تکمیل می‌شوند."/></section></> ;

  const pageContent:Record<string,()=>React.ReactNode>={dashboard:renderDashboard,finance:renderFinance,transactions:renderTransactions,study:renderStudy,exams:renderExams,studyplan:renderStudyPlan,tasks:renderTasks,flashcards:renderFlashcards,focus:renderFocus,accounts:renderAccounts,debts:renderDebts,reports:renderReports,grades:renderGrades,calendar:renderCalendar,notes:renderNotes,settings:renderSettings,help:()=>renderGeneric("راهنمای Aryon","حساب شخصی با نام کاربری ساخته می‌شود. اطلاعات مالی و آموزشی، از جمله یادداشت‌ها، در دیتابیس و به‌صورت جدا برای هر کاربر ذخیره می‌شوند.")};

  const submitAuth=async(e:React.FormEvent<HTMLFormElement>)=>{
    e.preventDefault();setAuthError("");
    const username=authForm.username.trim();
    if(!/^[a-zA-Z0-9_]{3,32}$/.test(username)){setAuthError("نام کاربری باید ۳ تا ۳۲ کاراکتر و فقط شامل حروف انگلیسی، عدد یا _ باشد.");return;}
    if(authForm.password.length<10||authForm.password.length>128){setAuthError("رمز عبور باید حداقل ۱۰ و حداکثر ۱۲۸ کاراکتر باشد.");return;}
    if(authMode==="register"&&authForm.password!==authForm.confirmPassword){setAuthError("تکرار رمز عبور مطابقت ندارد.");return;}
    if(authMode==="register"&&!authForm.registrationKey.trim()){setAuthError("کد دعوت را وارد کن.");return;}
    setAuthBusy(true);
    try{
      const response=await fetch(`/api/auth/${authMode}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({username,password:authForm.password,displayName:authForm.displayName,registrationKey:authForm.registrationKey})});
      const data=await response.json().catch(()=>({}));
      if(!response.ok){setAuthError(data.error||"درخواست انجام نشد.");return;}
      const me=await fetch("/api/auth/me",{cache:"no-store"});
      const meData=await me.json();
      if(!me.ok||!meData.user){setAuthError("ورود انجام شد اما نشست قابل بازیابی نیست. صفحه را تازه‌سازی کن.");return;}
      setCurrentUser(meData.user);setProfileName(meData.user.displayName||meData.user.username);setAuthState("signedIn");setAuthForm({username:"",displayName:"",password:"",confirmPassword:"",registrationKey:""});
    }catch{setAuthError("ارتباط با سرور برقرار نشد. مطمئن شو npm run dev فعال است و تنظیمات دیتابیس درست‌اند.");}
    finally{setAuthBusy(false);}
  };
  const logout=async()=>{try{await fetch("/api/auth/logout",{method:"POST"});}finally{setCurrentUser(null);setHydrated(false);setAuthState("signedOut");setPage("dashboard");}};

  if(authState==="checking"||(authState==="signedIn"&&(!currentUser||!hydrated||hydratedUserId!==currentUser.id)))return <main className="authshell"><section className="authcard authloading"><div className="authbrand">A</div><h1>ARYON</h1><p>در حال بررسی حساب کاربری…</p><div className="authspinner"/></section></main>;
  if(authState!=="signedIn"||!currentUser)return <main className="authshell"><section className="authcard"><div className="authbrand">A</div><p className="autheyebrow">فضای شخصی، امن و مستقل</p><h1>{authMode==="login"?"خوش آمدی":"ساخت حساب Aryon"}</h1><p className="authsubtitle">{authMode==="login"?"برای ورود به فضای شخصی خود، نام کاربری و رمز عبورت را وارد کن.":"برای ساخت حساب، اطلاعات زیر و کد دعوت مدیر را وارد کن."}</p><div className="authswitch"><button type="button" className={authMode==="login"?"active":""} onClick={()=>{setAuthMode("login");setAuthError("");}}>ورود</button><button type="button" className={authMode==="register"?"active":""} onClick={()=>{setAuthMode("register");setAuthError("");}}>ثبت‌نام</button></div><form className="authform" onSubmit={submitAuth}><label>نام کاربری<input autoComplete="username" value={authForm.username} onChange={e=>setAuthForm(v=>({...v,username:e.target.value}))} placeholder="مثلاً aryon_user" required minLength={3} maxLength={32}/></label>{authMode==="register"&&<label>نام نمایشی<input value={authForm.displayName} onChange={e=>setAuthForm(v=>({...v,displayName:e.target.value}))} placeholder="نامی که در برنامه دیده می‌شود" maxLength={60}/></label>}<label>رمز عبور<input type="password" autoComplete={authMode==="login"?"current-password":"new-password"} value={authForm.password} onChange={e=>setAuthForm(v=>({...v,password:e.target.value}))} placeholder="حداقل ۱۰ کاراکتر" required minLength={10} maxLength={128}/></label>{authMode==="register"&&<><label>تکرار رمز عبور<input type="password" autoComplete="new-password" value={authForm.confirmPassword} onChange={e=>setAuthForm(v=>({...v,confirmPassword:e.target.value}))} required minLength={10} maxLength={128}/></label><label>کد دعوت<input type="password" autoComplete="off" value={authForm.registrationKey} onChange={e=>setAuthForm(v=>({...v,registrationKey:e.target.value}))} placeholder="کد دعوت خصوصی" required/></label></>}{authError&&<div className="autherror" role="alert">{authError}</div>}<button className="authsubmit" type="submit" disabled={authBusy}>{authBusy?"در حال بررسی…":authMode==="login"?"ورود به Aryon":"ایجاد حساب کاربری"}</button></form><div className="authfoot"><LockKeyhole size={15}/> رمز عبور به‌صورت هش‌شده ذخیره می‌شود؛ ایمیل لازم نیست.</div></section><p className="authlegal">Aryon · فضای خصوصی برای اعضای دعوت‌شده</p></main>;

  return <div className="app"><Sidebar page={page} setPage={setPage} open={mobile} close={()=>setMobile(false)} user={currentUser} onLogout={logout}/><main className="main"><header className="topbar"><div className="crumb"><button className="hamb" onClick={()=>setMobile(true)}><Menu size={20}/></button><span>{currentUser.displayName||currentUser.username}</span><b>/</b><strong>{pageTitle[page]||"داشبورد"}</strong></div><div className="topright"><label className="topsearch"><Search size={16}/><input placeholder="جست‌وجو..." value={search} onChange={e=>setSearch(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")setPage("transactions");}}/></label><button className="bell" onClick={()=>setPage("settings")}><Bell size={17}/></button><button className="topavatar" onClick={()=>setPage("settings")} aria-label="فضای شخصی">{(currentUser.displayName||currentUser.username).slice(0,1).toLocaleUpperCase("fa-IR")}</button></div></header><div className="content"><div className="pageheading"><span>{pageTitle[page]||"داشبورد"}</span><span className="demo">حساب @{currentUser.username} · اطلاعات مالی و درسی در دیتابیس</span></div>{(pageContent[page]||renderDashboard)()}</div></main>
    {notice&&<div className="toast" role="status">{notice}<button onClick={()=>setNotice("")}><X size={15}/></button></div>}
    {appDialog&&<div className="modalback dialogback" onMouseDown={e=>{if(e.target===e.currentTarget)setAppDialog(null);}}><section className="modal appdialog" role="dialog" aria-modal="true" aria-labelledby="app-dialog-title"><div className="modalhead"><div><h2 id="app-dialog-title">{appDialog.title}</h2><p>{appDialog.description||"اطلاعات را وارد کن و ذخیره را بزن."}</p></div><button type="button" aria-label="بستن" onClick={()=>setAppDialog(null)}><X/></button></div>{appDialog.fields.length>0&&<div className="formgrid dialogform">{appDialog.fields.map(field=><Field key={field.key} label={field.label}>{field.type==="textarea"?<textarea rows={4} value={dialogValues[field.key]??""} placeholder={field.placeholder} onChange={e=>setDialogValues(v=>({...v,[field.key]:e.target.value}))}/>:field.type==="select"?<select value={dialogValues[field.key]??""} onChange={e=>setDialogValues(v=>({...v,[field.key]:e.target.value}))}>{(field.options||[]).map(option=><option key={option} value={option}>{option}</option>)}</select>:<input type={field.type||"text"} min={field.min} step={field.step} value={dialogValues[field.key]??""} placeholder={field.placeholder} onChange={e=>setDialogValues(v=>({...v,[field.key]:e.target.value}))}/>}</Field>)}</div>}<div className="modalactions"><button className="outline" type="button" onClick={()=>setAppDialog(null)}>انصراف</button><button className={appDialog.danger?"dangerButton":"primary"} type="button" onClick={submitDialog} disabled={dialogBusy}>{dialogBusy?"در حال انجام…":appDialog.confirmLabel||"ذخیره"}</button></div></section></div>}
    {modal&&<div className="modalback" onMouseDown={e=>{if(e.target===e.currentTarget)setModal(null);}}><div className="modal"><div className="modalhead"><div><h2>{modal==="tx"?(txType==="income"?"ثبت واریزی جدید":txType==="transfer"?"انتقال بین حساب‌ها":"ثبت هزینه جدید"):modal==="exam"?"افزودن امتحان":modal==="task"?"افزودن تکلیف یا پروژه":"افزودن درس"}</h2><p>اطلاعات را با دقت وارد کن.</p></div><button onClick={()=>setModal(null)}><X/></button></div>
      {modal==="tx"&&<div className="formgrid"><div className="segmented"><button className={txType==="expense"?"on":""} onClick={()=>setTxType("expense")}>هزینه</button><button className={txType==="income"?"on":""} onClick={()=>setTxType("income")}>واریزی</button><button className={txType==="transfer"?"on":""} onClick={()=>setTxType("transfer")}>انتقال</button></div><Field label="مبلغ (تومان)"><input type="number" min="1" value={txForm.amount} onChange={e=>setTxForm({...txForm,amount:e.target.value})} placeholder="مثلاً ۵۰۰۰۰۰"/></Field><Field label={txType==="income"?"عنوان واریزی":txType==="transfer"?"شرح انتقال":"چه چیزی خریدی / بابت چه چیزی پرداخت کردی؟"}><input value={txForm.title} onChange={e=>setTxForm({...txForm,title:e.target.value})} placeholder={txType==="income"?"مثلاً واریز سهم هزینه‌ها":"مثلاً خرید کتاب درسی"}/></Field><Field label={txType==="income"?"چه کسی واریز کرده؟":txType==="transfer"?"یادداشت یا شناسهٔ انتقال":"پرداخت به چه شخص یا فروشگاهی؟"}><input value={txForm.person} onChange={e=>setTxForm({...txForm,person:e.target.value})} placeholder="نام شخص، فروشگاه یا خودم"/></Field><Field label="بابت چه چیزی؟ / توضیحات"><input value={txForm.purpose} onChange={e=>setTxForm({...txForm,purpose:e.target.value})} placeholder="شرح دلیل تراکنش"/></Field>{txType!=="transfer"&&<Field label="دسته‌بندی"><select value={txForm.category} onChange={e=>setTxForm({...txForm,category:e.target.value})}>{["خوراک و خرید","آموزش","حمل‌ونقل","قبوض و خدمات","درآمد کاری","هدیه و کمک","دریافتی","سایر"].map(x=><option key={x}>{x}</option>)}</select></Field>}<Field label={txType==="transfer"?"حساب مبدأ":"حساب"}><select value={txForm.account} onChange={e=>setTxForm({...txForm,account:e.target.value})}>{accounts.map(x=><option key={x.id}>{x.name}</option>)}</select></Field>{txType==="transfer"&&<Field label="حساب مقصد"><select value={txForm.toAccount} onChange={e=>setTxForm({...txForm,toAccount:e.target.value})}>{accounts.map(x=><option key={x.id}>{x.name}</option>)}</select></Field>}<Field label="تاریخ"><input type="date" value={txForm.date} onChange={e=>setTxForm({...txForm,date:e.target.value})}/></Field><Field label="یادداشت تکمیلی"><input value={txForm.note} onChange={e=>setTxForm({...txForm,note:e.target.value})} placeholder="اختیاری"/></Field><div className="modalactions"><button className="outline" onClick={()=>setModal(null)}>انصراف</button><button className="primary" onClick={addTx} disabled={financeBusy||!financeReady}>{financeBusy?"در حال ثبت…":"ثبت تراکنش"}</button></div></div>}
      {modal==="exam"&&<div className="formgrid"><Field label="درس"><input value={examForm.subject} onChange={e=>setExamForm({...examForm,subject:e.target.value})} placeholder="نام درس را وارد کن؛ مثلاً ریاضی"/></Field><Field label="عنوان امتحان"><input value={examForm.title} onChange={e=>setExamForm({...examForm,title:e.target.value})}/></Field><Field label="تاریخ امتحان"><input type="date" value={examForm.date} onChange={e=>setExamForm({...examForm,date:e.target.value})}/></Field><Field label="فصل‌ها و مباحث"><input value={examForm.chapters} onChange={e=>setExamForm({...examForm,chapters:e.target.value})} placeholder="مثلاً فصل ۱ تا ۳"/></Field><Field label="میزان دشواری"><select value={examForm.difficulty} onChange={e=>setExamForm({...examForm,difficulty:e.target.value})}><option>آسان</option><option>متوسط</option><option>سخت</option></select></Field><Field label="ساعت مطالعهٔ هدف"><input type="number" min="1" max="100" value={examForm.hours} onChange={e=>setExamForm({...examForm,hours:e.target.value})}/></Field><div className="modalactions"><button className="outline" onClick={()=>setModal(null)}>انصراف</button><button className="primary" onClick={addExam}>ثبت امتحان</button></div></div>}
      {modal==="task"&&<div className="formgrid"><Field label="عنوان کار"><input value={taskForm.title} onChange={e=>setTaskForm({...taskForm,title:e.target.value})} placeholder="مثلاً حل تمرین صفحه ۴۰"/></Field><Field label="درس"><input value={taskForm.subject} onChange={e=>setTaskForm({...taskForm,subject:e.target.value})} placeholder="نام درس را وارد کن؛ مثلاً فیزیک"/></Field><Field label="نوع کار"><select value={taskForm.kind} onChange={e=>setTaskForm({...taskForm,kind:e.target.value})}><option>تکلیف</option><option>پروژه</option><option>مرور</option><option>مطالعه</option></select></Field><Field label="مهلت انجام"><input type="date" value={taskForm.due} onChange={e=>setTaskForm({...taskForm,due:e.target.value})}/></Field><div className="modalactions"><button className="outline" onClick={()=>setModal(null)}>انصراف</button><button className="primary" onClick={addTask}>افزودن کار</button></div></div>}
      {modal==="subject"&&<div className="formgrid"><Field label="نام درس"><input value={subjectForm.name} onChange={e=>setSubjectForm({...subjectForm,name:e.target.value})} placeholder="مثلاً زیست‌شناسی"/></Field><Field label="نام دبیر (اختیاری)"><input value={subjectForm.teacher} onChange={e=>setSubjectForm({...subjectForm,teacher:e.target.value})}/></Field><Field label="رنگ درس"><input type="color" value={subjectForm.color} onChange={e=>setSubjectForm({...subjectForm,color:e.target.value})}/></Field><div className="modalactions"><button className="outline" onClick={()=>setModal(null)}>انصراف</button><button className="primary" onClick={addSubject}>افزودن درس</button></div></div>}
    </div></div>}
  </div>;
}

function TransactionTable({rows,onDelete}:{rows:Tx[];onDelete:(id:string)=>void}) {
  if(!rows.length)return <Empty title="تراکنشی پیدا نشد" desc="با ثبت واریزی یا هزینه، دفتر مالی‌ات را بساز."/>;
  return <div className="tablewrap"><table><thead><tr><th>عنوان</th><th>شخص / فروشگاه</th><th>بابت</th><th>دسته</th><th>تاریخ</th><th>مبلغ</th><th></th></tr></thead><tbody>{rows.map(t=><tr key={t.id}><td><b>{t.title}</b><small>{t.type==="transfer"?`${t.account} ← ${t.destinationAccount||"حساب مقصد"}`:t.account} · {t.note}</small></td><td>{t.person||"—"}</td><td>{t.purpose||"—"}</td><td>{t.category}</td><td>{new Date(t.date+"T12:00:00").toLocaleDateString("fa-IR")}</td><td className={t.type==="income"?"income":t.type==="transfer"?"transfer":"expense"}>{t.type==="income"?"+":t.type==="transfer"?"↔":"−"} {money(t.amount)}</td><td><button className="icondelete" onClick={()=>onDelete(t.id)} title="حذف"><Trash2 size={15}/></button></td></tr>)}</tbody></table></div>;
}
