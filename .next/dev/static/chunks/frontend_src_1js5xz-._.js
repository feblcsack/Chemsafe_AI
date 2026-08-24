(globalThis["TURBOPACK"] || (globalThis["TURBOPACK"] = [])).push([typeof document === "object" ? document.currentScript : undefined,
"[project]/frontend/src/app/admin/zones/new/page.tsx [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>NewZonePage
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$build$2f$polyfills$2f$process$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = /*#__PURE__*/ __turbopack_context__.i("[project]/frontend/node_modules/next/dist/build/polyfills/process.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/node_modules/next/dist/compiled/react/jsx-dev-runtime.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/node_modules/next/dist/compiled/react/index.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$navigation$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/node_modules/next/navigation.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$client$2f$app$2d$dir$2f$link$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/node_modules/next/dist/client/app-dir/link.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$qrcode$2e$react$2f$lib$2f$esm$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/node_modules/qrcode.react/lib/esm/index.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$components$2f$GHSScanner$2e$tsx__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/src/components/GHSScanner.tsx [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$lib$2f$supabase$2f$userContext$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/src/lib/supabase/userContext.ts [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$components$2f$ui$2f$card$2e$tsx__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/src/components/ui/card.tsx [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$components$2f$ui$2f$input$2e$tsx__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/src/components/ui/input.tsx [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$components$2f$ui$2f$button$2e$tsx__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/src/components/ui/button.tsx [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$lucide$2d$react$2f$dist$2f$esm$2f$icons$2f$circle$2d$check$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$export__default__as__CheckCircle2$3e$__ = __turbopack_context__.i("[project]/frontend/node_modules/lucide-react/dist/esm/icons/circle-check.mjs [app-client] (ecmascript) <export default as CheckCircle2>");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$lucide$2d$react$2f$dist$2f$esm$2f$icons$2f$arrow$2d$left$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$export__default__as__ArrowLeft$3e$__ = __turbopack_context__.i("[project]/frontend/node_modules/lucide-react/dist/esm/icons/arrow-left.mjs [app-client] (ecmascript) <export default as ArrowLeft>");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$lucide$2d$react$2f$dist$2f$esm$2f$icons$2f$scan$2d$line$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$export__default__as__ScanLine$3e$__ = __turbopack_context__.i("[project]/frontend/node_modules/lucide-react/dist/esm/icons/scan-line.mjs [app-client] (ecmascript) <export default as ScanLine>");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$lucide$2d$react$2f$dist$2f$esm$2f$icons$2f$clipboard$2d$check$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$export__default__as__ClipboardCheck$3e$__ = __turbopack_context__.i("[project]/frontend/node_modules/lucide-react/dist/esm/icons/clipboard-check.mjs [app-client] (ecmascript) <export default as ClipboardCheck>");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$lucide$2d$react$2f$dist$2f$esm$2f$icons$2f$flag$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$export__default__as__Flag$3e$__ = __turbopack_context__.i("[project]/frontend/node_modules/lucide-react/dist/esm/icons/flag.mjs [app-client] (ecmascript) <export default as Flag>");
;
var _s = __turbopack_context__.k.signature();
"use client";
;
;
;
;
;
;
;
;
;
;
const SUGGESTED_PPE = {
    GHS_Symbol_CORROSION: [
        "gloves",
        "goggles"
    ],
    GHS_Symbol_FLAME: [
        "fire-resistant suit"
    ],
    GHS_Symbol_HEALTH_HAZARD: [
        "mask",
        "gloves"
    ],
    GHS_Symbol_SKULL_AND_CROSSBONES: [
        "mask",
        "gloves",
        "goggles"
    ],
    GHS_Symbol_GAS_CYLINDER: [
        "goggles"
    ]
};
const STEPS = [
    {
        key: "scan",
        label: "Scan",
        icon: __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$lucide$2d$react$2f$dist$2f$esm$2f$icons$2f$scan$2d$line$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$export__default__as__ScanLine$3e$__["ScanLine"]
    },
    {
        key: "confirm",
        label: "Confirm",
        icon: __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$lucide$2d$react$2f$dist$2f$esm$2f$icons$2f$clipboard$2d$check$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$export__default__as__ClipboardCheck$3e$__["ClipboardCheck"]
    },
    {
        key: "done",
        label: "Done",
        icon: __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$lucide$2d$react$2f$dist$2f$esm$2f$icons$2f$flag$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$export__default__as__Flag$3e$__["Flag"]
    }
];
function NewZonePage() {
    _s();
    const [step, setStep] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])("scan");
    const [zoneName, setZoneName] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])("");
    const [detections, setDetections] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])([]);
    const [ppe, setPpe] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])([]);
    const [createdZoneId, setCreatedZoneId] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])(null);
    const [isLoading, setIsLoading] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])(false);
    const [ocrText, setOcrText] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])("");
    const router = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$navigation$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useRouter"])();
    function handleScanResult(dets, text, confidence) {
        setDetections(dets);
        setOcrText(text);
        // Enhanced PPE recommendations
        const suggested = new Set();
        dets.forEach((d)=>{
            const recommendations = SUGGESTED_PPE[d.class] || [];
            recommendations.forEach((p)=>suggested.add(p));
            // Additional smart recommendations based on GHS classes
            if (d.class === "GHS_Symbol_EXPLODING_BOMB" || d.class === "GHS_Symbol_FLAME") {
                suggested.add("safety_boots");
                suggested.add("helmet");
            } else if (d.class === "GHS_Symbol_CORROSION" || d.class === "GHS_Symbol_SKULL_AND_CROSSBONES") {
                suggested.add("respirator");
                suggested.add("face_shield");
            } else if (d.class === "GHS_Symbol_HEALTH_HAZARD") {
                suggested.add("gloves");
                suggested.add("respirator");
            }
        });
        // Always recommend basic PPE for chemical environments
        if (dets.length > 0) {
            suggested.add("safety_goggles");
            suggested.add("gloves");
        }
        setPpe(Array.from(suggested));
        setStep("confirm");
    }
    async function handleConfirm() {
        setIsLoading(true);
        try {
            const context = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$lib$2f$supabase$2f$userContext$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["resolveCurrentUserContext"])();
            if (!context.user) {
                router.push("/login");
                return;
            }
            if (!context.orgId) {
                alert("Gagal mengambil data organisasi. Coba muat ulang.");
                return;
            }
            const res = await fetch(`${("TURBOPACK compile-time value", "http://localhost:8000")}/zones`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    org_id: context.orgId,
                    name: zoneName,
                    hazard_types: detections.map((d)=>d.class),
                    required_ppe: ppe,
                    created_by: context.user.id
                })
            });
            if (!res.ok) {
                const errorBody = await res.json().catch(()=>null);
                throw new Error(errorBody?.detail || errorBody?.message || `API Error: ${res.statusText}`);
            }
            const data = await res.json();
            setCreatedZoneId(data.zone.id);
            setStep("done");
        } catch (error) {
            console.error("Error creating zone:", error);
            alert("Terjadi kesalahan saat menyimpan zone.");
        } finally{
            setIsLoading(false);
        }
    }
    const currentIndex = STEPS.findIndex((s)=>s.key === step);
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("main", {
        className: "min-h-screen bg-ink text-paper",
        children: [
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                className: "border-b border-white/10 px-6 py-4",
                children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                    className: "max-w-md mx-auto flex items-center justify-between",
                    children: [
                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$client$2f$app$2d$dir$2f$link$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["default"], {
                            href: "/admin/dashboard",
                            className: "inline-flex items-center gap-1.5 text-xs text-steel hover:text-paper transition-colors",
                            children: [
                                /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$lucide$2d$react$2f$dist$2f$esm$2f$icons$2f$arrow$2d$left$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$export__default__as__ArrowLeft$3e$__["ArrowLeft"], {
                                    size: 13
                                }, void 0, false, {
                                    fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                    lineNumber: 125,
                                    columnNumber: 13
                                }, this),
                                " Dashboard"
                            ]
                        }, void 0, true, {
                            fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                            lineNumber: 121,
                            columnNumber: 11
                        }, this),
                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                            className: "text-xs text-steel",
                            children: "New zone assessment"
                        }, void 0, false, {
                            fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                            lineNumber: 127,
                            columnNumber: 11
                        }, this)
                    ]
                }, void 0, true, {
                    fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                    lineNumber: 120,
                    columnNumber: 9
                }, this)
            }, void 0, false, {
                fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                lineNumber: 119,
                columnNumber: 7
            }, this),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                className: "max-w-md mx-auto px-6 py-8",
                children: [
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                        className: "flex items-center mb-8",
                        children: STEPS.map((s, i)=>{
                            const Icon = s.icon;
                            const isActive = i === currentIndex;
                            const isDone = i < currentIndex;
                            return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                className: "flex items-center flex-1 last:flex-none",
                                children: [
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                        className: "flex flex-col items-center gap-1.5",
                                        children: [
                                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                                className: `w-8 h-8 rounded-full flex items-center justify-center border transition-colors ${isDone ? "bg-safe/20 border-safe text-safe" : isActive ? "bg-hazard/15 border-hazard text-hazard" : "bg-white/5 border-white/15 text-steel"}`,
                                                children: isDone ? /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$lucide$2d$react$2f$dist$2f$esm$2f$icons$2f$circle$2d$check$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$export__default__as__CheckCircle2$3e$__["CheckCircle2"], {
                                                    size: 15
                                                }, void 0, false, {
                                                    fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                                    lineNumber: 150,
                                                    columnNumber: 31
                                                }, this) : /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(Icon, {
                                                    size: 14
                                                }, void 0, false, {
                                                    fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                                    lineNumber: 150,
                                                    columnNumber: 60
                                                }, this)
                                            }, void 0, false, {
                                                fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                                lineNumber: 141,
                                                columnNumber: 19
                                            }, this),
                                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                                                className: `text-[10px] font-medium ${isActive ? "text-paper" : "text-steel"}`,
                                                children: s.label
                                            }, void 0, false, {
                                                fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                                lineNumber: 152,
                                                columnNumber: 19
                                            }, this)
                                        ]
                                    }, void 0, true, {
                                        fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                        lineNumber: 140,
                                        columnNumber: 17
                                    }, this),
                                    i < STEPS.length - 1 && /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                        className: `h-px flex-1 mx-2 mb-4 ${isDone ? "bg-safe/40" : "bg-white/10"}`
                                    }, void 0, false, {
                                        fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                        lineNumber: 157,
                                        columnNumber: 19
                                    }, this)
                                ]
                            }, s.key, true, {
                                fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                lineNumber: 139,
                                columnNumber: 15
                            }, this);
                        })
                    }, void 0, false, {
                        fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                        lineNumber: 133,
                        columnNumber: 9
                    }, this),
                    step === "scan" && /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                        children: [
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("h1", {
                                className: "font-display text-lg font-bold mb-1",
                                children: "Assess the zone"
                            }, void 0, false, {
                                fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                lineNumber: 166,
                                columnNumber: 13
                            }, this),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                className: "text-steel text-xs mb-5",
                                children: "Name the zone, then scan a representative chemical label to detect hazards."
                            }, void 0, false, {
                                fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                lineNumber: 167,
                                columnNumber: 13
                            }, this),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$components$2f$ui$2f$input$2e$tsx__$5b$app$2d$client$5d$__$28$ecmascript$29$__["Input"], {
                                placeholder: "Zone name (e.g. Chemical Storage Warehouse)",
                                value: zoneName,
                                onChange: (e)=>setZoneName(e.target.value),
                                className: "mb-4",
                                required: true
                            }, void 0, false, {
                                fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                lineNumber: 170,
                                columnNumber: 13
                            }, this),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$components$2f$GHSScanner$2e$tsx__$5b$app$2d$client$5d$__$28$ecmascript$29$__["default"], {
                                onResult: (dets, text, conf)=>handleScanResult(dets, text, conf)
                            }, void 0, false, {
                                fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                lineNumber: 177,
                                columnNumber: 13
                            }, this)
                        ]
                    }, void 0, true, {
                        fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                        lineNumber: 165,
                        columnNumber: 11
                    }, this),
                    step === "confirm" && /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                        className: "space-y-4",
                        children: [
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                children: [
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("h1", {
                                        className: "font-display text-lg font-bold mb-1",
                                        children: "Confirm requirements"
                                    }, void 0, false, {
                                        fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                        lineNumber: 184,
                                        columnNumber: 15
                                    }, this),
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                        className: "text-steel text-xs",
                                        children: "Review the detected hazards and adjust PPE requirements before saving."
                                    }, void 0, false, {
                                        fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                        lineNumber: 185,
                                        columnNumber: 15
                                    }, this)
                                ]
                            }, void 0, true, {
                                fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                lineNumber: 183,
                                columnNumber: 13
                            }, this),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$components$2f$ui$2f$card$2e$tsx__$5b$app$2d$client$5d$__$28$ecmascript$29$__["Card"], {
                                className: "bg-white/[0.02] border-white/10",
                                children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$components$2f$ui$2f$card$2e$tsx__$5b$app$2d$client$5d$__$28$ecmascript$29$__["CardContent"], {
                                    className: "pt-4 pb-4",
                                    children: [
                                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                            className: "font-display font-semibold text-xs uppercase tracking-wide text-steel mb-2",
                                            children: "Detected hazards"
                                        }, void 0, false, {
                                            fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                            lineNumber: 192,
                                            columnNumber: 17
                                        }, this),
                                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("ul", {
                                            className: "text-sm space-y-1",
                                            children: [
                                                detections.map((d, i)=>/*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("li", {
                                                        className: "flex items-center gap-2",
                                                        children: [
                                                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                                                                className: "w-1 h-1 rounded-full bg-hazard"
                                                            }, void 0, false, {
                                                                fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                                                lineNumber: 198,
                                                                columnNumber: 23
                                                            }, this),
                                                            d.class.replace("GHS_Symbol_", "")
                                                        ]
                                                    }, i, true, {
                                                        fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                                        lineNumber: 197,
                                                        columnNumber: 21
                                                    }, this)),
                                                detections.length === 0 && /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("li", {
                                                    className: "text-steel text-xs",
                                                    children: "No pictograms detected on this scan."
                                                }, void 0, false, {
                                                    fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                                    lineNumber: 203,
                                                    columnNumber: 21
                                                }, this)
                                            ]
                                        }, void 0, true, {
                                            fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                            lineNumber: 195,
                                            columnNumber: 17
                                        }, this)
                                    ]
                                }, void 0, true, {
                                    fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                    lineNumber: 191,
                                    columnNumber: 15
                                }, this)
                            }, void 0, false, {
                                fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                lineNumber: 190,
                                columnNumber: 13
                            }, this),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                children: [
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                        className: "font-display font-semibold text-xs uppercase tracking-wide text-steel mb-2",
                                        children: "Required PPE (edit if needed)"
                                    }, void 0, false, {
                                        fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                        lineNumber: 210,
                                        columnNumber: 15
                                    }, this),
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$components$2f$ui$2f$input$2e$tsx__$5b$app$2d$client$5d$__$28$ecmascript$29$__["Input"], {
                                        value: ppe.join(", "),
                                        onChange: (e)=>setPpe(e.target.value.split(",").map((s)=>s.trim()))
                                    }, void 0, false, {
                                        fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                        lineNumber: 213,
                                        columnNumber: 15
                                    }, this)
                                ]
                            }, void 0, true, {
                                fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                lineNumber: 209,
                                columnNumber: 13
                            }, this),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$components$2f$ui$2f$button$2e$tsx__$5b$app$2d$client$5d$__$28$ecmascript$29$__["Button"], {
                                onClick: handleConfirm,
                                className: "w-full",
                                disabled: isLoading || !zoneName.trim(),
                                children: isLoading ? "Saving…" : "Save zone and generate QR"
                            }, void 0, false, {
                                fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                lineNumber: 219,
                                columnNumber: 13
                            }, this),
                            !zoneName.trim() && /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                className: "text-[11px] text-steel text-center",
                                children: "Go back and name the zone to continue."
                            }, void 0, false, {
                                fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                lineNumber: 227,
                                columnNumber: 15
                            }, this)
                        ]
                    }, void 0, true, {
                        fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                        lineNumber: 182,
                        columnNumber: 11
                    }, this),
                    step === "done" && createdZoneId && /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                        className: "text-center space-y-4",
                        children: [
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                className: "inline-flex items-center gap-2 text-safe font-display font-semibold text-sm",
                                children: [
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$lucide$2d$react$2f$dist$2f$esm$2f$icons$2f$circle$2d$check$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$export__default__as__CheckCircle2$3e$__["CheckCircle2"], {
                                        size: 18
                                    }, void 0, false, {
                                        fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                        lineNumber: 235,
                                        columnNumber: 15
                                    }, this),
                                    " Zone created successfully"
                                ]
                            }, void 0, true, {
                                fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                lineNumber: 234,
                                columnNumber: 13
                            }, this),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                className: "bg-white p-4 inline-block rounded",
                                children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$qrcode$2e$react$2f$lib$2f$esm$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["QRCodeSVG"], {
                                    value: createdZoneId,
                                    size: 200
                                }, void 0, false, {
                                    fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                    lineNumber: 238,
                                    columnNumber: 15
                                }, this)
                            }, void 0, false, {
                                fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                lineNumber: 237,
                                columnNumber: 13
                            }, this),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                className: "text-sm text-steel max-w-xs mx-auto",
                                children: "Print or display this QR code at the work zone. Workers scan it to check in."
                            }, void 0, false, {
                                fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                lineNumber: 240,
                                columnNumber: 13
                            }, this),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$components$2f$ui$2f$button$2e$tsx__$5b$app$2d$client$5d$__$28$ecmascript$29$__["Button"], {
                                variant: "link",
                                onClick: ()=>router.push("/admin/dashboard"),
                                children: "Back to dashboard"
                            }, void 0, false, {
                                fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                                lineNumber: 243,
                                columnNumber: 13
                            }, this)
                        ]
                    }, void 0, true, {
                        fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                        lineNumber: 233,
                        columnNumber: 11
                    }, this)
                ]
            }, void 0, true, {
                fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
                lineNumber: 131,
                columnNumber: 7
            }, this)
        ]
    }, void 0, true, {
        fileName: "[project]/frontend/src/app/admin/zones/new/page.tsx",
        lineNumber: 118,
        columnNumber: 5
    }, this);
}
_s(NewZonePage, "BnRH5CRFAAeyObte7avcszYhh/g=", false, function() {
    return [
        __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$navigation$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useRouter"]
    ];
});
_c = NewZonePage;
var _c;
__turbopack_context__.k.register(_c, "NewZonePage");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/frontend/src/components/GHSScanner.tsx [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>GHSScanner
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/node_modules/next/dist/compiled/react/jsx-dev-runtime.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/node_modules/next/dist/compiled/react/index.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$framer$2d$motion$2f$dist$2f$es$2f$components$2f$AnimatePresence$2f$index$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/node_modules/framer-motion/dist/es/components/AnimatePresence/index.mjs [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$framer$2d$motion$2f$dist$2f$es$2f$render$2f$components$2f$motion$2f$proxy$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/node_modules/framer-motion/dist/es/render/components/motion/proxy.mjs [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$lib$2f$onnx$2f$inference$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/src/lib/onnx/inference.ts [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$lib$2f$ocr$2f$extractText$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/src/lib/ocr/extractText.ts [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$lucide$2d$react$2f$dist$2f$esm$2f$icons$2f$loader$2d$circle$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$export__default__as__Loader2$3e$__ = __turbopack_context__.i("[project]/frontend/node_modules/lucide-react/dist/esm/icons/loader-circle.mjs [app-client] (ecmascript) <export default as Loader2>");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$lucide$2d$react$2f$dist$2f$esm$2f$icons$2f$circle$2d$check$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$export__default__as__CheckCircle2$3e$__ = __turbopack_context__.i("[project]/frontend/node_modules/lucide-react/dist/esm/icons/circle-check.mjs [app-client] (ecmascript) <export default as CheckCircle2>");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$lucide$2d$react$2f$dist$2f$esm$2f$icons$2f$scan$2d$search$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$export__default__as__ScanSearch$3e$__ = __turbopack_context__.i("[project]/frontend/node_modules/lucide-react/dist/esm/icons/scan-search.mjs [app-client] (ecmascript) <export default as ScanSearch>");
;
var _s = __turbopack_context__.k.signature();
"use client";
;
;
;
;
;
function GHSScanner({ onResult }) {
    _s();
    const videoRef = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useRef"])(null);
    const canvasRef = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useRef"])(null);
    const previewTimeoutRef = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useRef"])(null);
    const previewInFlightRef = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useRef"])(false);
    const captureInProgressRef = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useRef"])(false);
    const successTimeoutRef = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useRef"])(null);
    const animationFrameRef = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useRef"])(null);
    const [ready, setReady] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])(false);
    const [modelProgress, setModelProgress] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])(0); // 0-100, null once loaded
    const [scanning, setScanning] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])(false);
    const [error, setError] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])(null);
    const [liveDetections, setLiveDetections] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])([]);
    const [displayDetections, setDisplayDetections] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])([]); // Smoothed detections for rendering
    const [captureSuccess, setCaptureSuccess] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])(false);
    const [captureStatus, setCaptureStatus] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])(null);
    const [videoSize, setVideoSize] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])({
        width: 1,
        height: 1
    });
    const isMobileDevice = typeof navigator !== "undefined" && (navigator.maxTouchPoints > 0 || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent));
    const previewIntervalMs = isMobileDevice ? 1400 : 700;
    const captureTimeoutMs = isMobileDevice ? 45000 : 15000;
    const cameraConstraints = isMobileDevice ? {
        facingMode: "environment",
        width: {
            ideal: 960
        },
        height: {
            ideal: 540
        },
        frameRate: {
            ideal: 15,
            max: 24
        }
    } : {
        facingMode: "environment",
        width: {
            ideal: 1280
        },
        height: {
            ideal: 720
        },
        frameRate: {
            ideal: 24,
            max: 30
        }
    };
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useEffect"])({
        "GHSScanner.useEffect": ()=>{
            let stream;
            ({
                "GHSScanner.useEffect": async ()=>{
                    try {
                        stream = await navigator.mediaDevices.getUserMedia({
                            video: cameraConstraints
                        });
                        if (videoRef.current) {
                            videoRef.current.srcObject = stream;
                            setReady(true);
                        }
                    } catch  {
                        setError("Couldn't access the camera. Check your browser permissions.");
                    }
                }
            })["GHSScanner.useEffect"]();
            return ({
                "GHSScanner.useEffect": ()=>stream?.getTracks().forEach({
                        "GHSScanner.useEffect": (t)=>t.stop()
                    }["GHSScanner.useEffect"])
            })["GHSScanner.useEffect"];
        }
    }["GHSScanner.useEffect"], []);
    // Kick off the ~12MB GHS model download in parallel with camera setup, so
    // it's ready (or close to it) by the time the user wants to scan. Without
    // this, the model silently downloads on the first preview tick with no
    // feedback — this surfaces that as a progress bar instead.
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useEffect"])({
        "GHSScanner.useEffect": ()=>{
            let cancelled = false;
            (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$lib$2f$onnx$2f$inference$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["getSession"])({
                "GHSScanner.useEffect": ({ loaded, total })=>{
                    if (cancelled) return;
                    setModelProgress(total > 0 ? Math.round(loaded / total * 100) : null);
                }
            }["GHSScanner.useEffect"]).then({
                "GHSScanner.useEffect": ()=>{
                    if (!cancelled) setModelProgress(null);
                }
            }["GHSScanner.useEffect"]).catch({
                "GHSScanner.useEffect": ()=>{
                    if (!cancelled) setError("Couldn't load the detection model. Check your connection and reload.");
                }
            }["GHSScanner.useEffect"]);
            return ({
                "GHSScanner.useEffect": ()=>{
                    cancelled = true;
                }
            })["GHSScanner.useEffect"];
        }
    }["GHSScanner.useEffect"], []);
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useEffect"])({
        "GHSScanner.useEffect": ()=>{
            const video = videoRef.current;
            if (!video) return;
            const updateSize = {
                "GHSScanner.useEffect.updateSize": ()=>{
                    if (video.videoWidth > 0 && video.videoHeight > 0) {
                        setVideoSize({
                            width: video.videoWidth,
                            height: video.videoHeight
                        });
                    }
                }
            }["GHSScanner.useEffect.updateSize"];
            updateSize();
            video.addEventListener("loadedmetadata", updateSize);
            video.addEventListener("resize", updateSize);
            return ({
                "GHSScanner.useEffect": ()=>{
                    video.removeEventListener("loadedmetadata", updateSize);
                    video.removeEventListener("resize", updateSize);
                }
            })["GHSScanner.useEffect"];
        }
    }["GHSScanner.useEffect"], [
        ready
    ]);
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useEffect"])({
        "GHSScanner.useEffect": ()=>{
            if (!ready) return;
            let cancelled = false;
            const schedulePreview = {
                "GHSScanner.useEffect.schedulePreview": (delayMs)=>{
                    if (cancelled) return;
                    previewTimeoutRef.current = window.setTimeout({
                        "GHSScanner.useEffect.schedulePreview": async ()=>{
                            if (cancelled || previewInFlightRef.current || captureInProgressRef.current || !videoRef.current) {
                                schedulePreview(previewIntervalMs);
                                return;
                            }
                            previewInFlightRef.current = true;
                            try {
                                const dets = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$lib$2f$onnx$2f$inference$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["detectGHS"])(videoRef.current, {
                                    confidenceThreshold: 0.4
                                });
                                if (!cancelled && !captureInProgressRef.current) {
                                    setLiveDetections(dets);
                                }
                            } catch  {
                            // silent — live preview is best-effort, the capture flow handles real errors
                            } finally{
                                previewInFlightRef.current = false;
                                schedulePreview(previewIntervalMs);
                            }
                        }
                    }["GHSScanner.useEffect.schedulePreview"], delayMs);
                }
            }["GHSScanner.useEffect.schedulePreview"];
            schedulePreview(0);
            return ({
                "GHSScanner.useEffect": ()=>{
                    cancelled = true;
                    if (previewTimeoutRef.current !== null) {
                        window.clearTimeout(previewTimeoutRef.current);
                        previewTimeoutRef.current = null;
                    }
                }
            })["GHSScanner.useEffect"];
        }
    }["GHSScanner.useEffect"], [
        ready
    ]);
    // ===== SMOOTH RENDER LOOP =====
    // Interpolate from current displayDetections to new liveDetections
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useEffect"])({
        "GHSScanner.useEffect": ()=>{
            if (!ready) return;
            const smoothingFactor = 0.3; // Higher = faster convergence, lower = smoother
            const gracePeriodFrames = 8; // Keep box visible for N frames after detection lost
            const detectionPersistence = new Map(); // Track how long since last seen
            const renderLoop = {
                "GHSScanner.useEffect.renderLoop": ()=>{
                    if (!ready) return;
                    // Smooth transition: exponential moving average of box positions
                    setDisplayDetections({
                        "GHSScanner.useEffect.renderLoop": (prev)=>{
                            const newDisplay = [];
                            const seenKeys = new Set();
                            // Update existing detections or add new ones
                            liveDetections.forEach({
                                "GHSScanner.useEffect.renderLoop": (live)=>{
                                    const key = live.class;
                                    seenKeys.add(key);
                                    detectionPersistence.set(key, 0); // Reset persistence counter
                                    const existing = prev.find({
                                        "GHSScanner.useEffect.renderLoop.existing": (p)=>p.class === key
                                    }["GHSScanner.useEffect.renderLoop.existing"]);
                                    if (existing) {
                                        // Interpolate box position
                                        const smoothedBox = [
                                            existing.box[0] * (1 - smoothingFactor) + live.box[0] * smoothingFactor,
                                            existing.box[1] * (1 - smoothingFactor) + live.box[1] * smoothingFactor,
                                            existing.box[2] * (1 - smoothingFactor) + live.box[2] * smoothingFactor,
                                            existing.box[3] * (1 - smoothingFactor) + live.box[3] * smoothingFactor
                                        ];
                                        newDisplay.push({
                                            ...live,
                                            box: smoothedBox,
                                            confidence: existing.confidence * 0.7 + live.confidence * 0.3
                                        });
                                    } else {
                                        // New detection, add directly
                                        newDisplay.push(live);
                                    }
                                }
                            }["GHSScanner.useEffect.renderLoop"]);
                            // Keep detections that were recently seen (grace period)
                            prev.forEach({
                                "GHSScanner.useEffect.renderLoop": (p)=>{
                                    if (!seenKeys.has(p.class)) {
                                        const frames = detectionPersistence.get(p.class) || 0;
                                        if (frames < gracePeriodFrames) {
                                            detectionPersistence.set(p.class, frames + 1);
                                            newDisplay.push(p); // Keep showing it
                                        } else {
                                            detectionPersistence.delete(p.class); // Remove after grace period
                                        }
                                    }
                                }
                            }["GHSScanner.useEffect.renderLoop"]);
                            return newDisplay;
                        }
                    }["GHSScanner.useEffect.renderLoop"]);
                    animationFrameRef.current = requestAnimationFrame(renderLoop);
                }
            }["GHSScanner.useEffect.renderLoop"];
            animationFrameRef.current = requestAnimationFrame(renderLoop);
            return ({
                "GHSScanner.useEffect": ()=>{
                    if (animationFrameRef.current !== null) {
                        cancelAnimationFrame(animationFrameRef.current);
                        animationFrameRef.current = null;
                    }
                }
            })["GHSScanner.useEffect"];
        }
    }["GHSScanner.useEffect"], [
        ready,
        liveDetections
    ]);
    const handleCapture = async ()=>{
        if (!videoRef.current || !canvasRef.current) {
            console.warn("Cannot capture: video or canvas not ready");
            return;
        }
        console.log("Starting GHS capture...");
        setScanning(true);
        setError(null);
        captureInProgressRef.current = true;
        setCaptureSuccess(false);
        setCaptureStatus("Mendeteksi pictogram...");
        // Add timeout protection
        const timeoutId = setTimeout(()=>{
            if (captureInProgressRef.current) {
                // Silent timeout - just reset state
                captureInProgressRef.current = false;
                setScanning(false);
                setCaptureStatus(null);
                setError("Scan timeout. Please try again.");
            }
        }, captureTimeoutMs);
        try {
            console.log("Detecting GHS symbols...");
            const detections = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$lib$2f$onnx$2f$inference$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["detectGHS"])(videoRef.current, {
                confidenceThreshold: 0.35
            });
            console.log("Detections found:", detections.length, detections);
            setLiveDetections(detections);
            setCaptureSuccess(true);
            setCaptureStatus(detections.length > 0 ? `${detections.length} pictogram${detections.length > 1 ? 's' : ''} found` : "Label captured successfully");
            if (successTimeoutRef.current !== null) {
                window.clearTimeout(successTimeoutRef.current);
            }
            await new Promise((resolve)=>{
                successTimeoutRef.current = window.setTimeout(resolve, 650);
            });
            console.log("Running OCR...");
            setCaptureStatus("Membaca teks...");
            const canvas = canvasRef.current;
            canvas.width = videoRef.current.videoWidth;
            canvas.height = videoRef.current.videoHeight;
            canvas.getContext("2d").drawImage(videoRef.current, 0, 0);
            const ocr = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$lib$2f$ocr$2f$extractText$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["extractText"])(canvas);
            console.log("OCR result:", ocr);
            console.log("Calling onResult callback...");
            void Promise.resolve(onResult(detections, ocr.text, ocr.confidence)).catch((err)=>{
                console.error("Scan result handler failed:", err);
            });
            console.log("Capture completed successfully");
        } catch (err) {
            console.error("Detection failed:", err);
            setError(err instanceof Error ? err.message : "Detection failed. Try again with better lighting.");
        } finally{
            clearTimeout(timeoutId);
            if (successTimeoutRef.current !== null) {
                window.clearTimeout(successTimeoutRef.current);
                successTimeoutRef.current = null;
            }
            setCaptureSuccess(false);
            setCaptureStatus(null);
            captureInProgressRef.current = false;
            setScanning(false);
            console.log("Capture cleanup complete");
        }
    };
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
        className: "relative w-full max-w-md mx-auto",
        children: [
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                className: "font-hand text-[#B8481E] text-sm mb-2 ml-1 -rotate-1",
                children: ready ? "center the label in frame" : "waking up the camera…"
            }, void 0, false, {
                fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                lineNumber: 298,
                columnNumber: 7
            }, this),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$framer$2d$motion$2f$dist$2f$es$2f$render$2f$components$2f$motion$2f$proxy$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__["motion"].div, {
                animate: captureSuccess ? {
                    scale: 1.01
                } : {
                    scale: 1
                },
                transition: {
                    type: "spring",
                    stiffness: 220,
                    damping: 20
                },
                className: "relative rounded-sm overflow-hidden border-[3px] border-dashed border-[#1C1A16]/70 bg-[#1C1A16] aspect-[3/4]",
                children: [
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("video", {
                        ref: videoRef,
                        autoPlay: true,
                        playsInline: true,
                        muted: true,
                        className: "w-full h-full object-cover"
                    }, void 0, false, {
                        fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                        lineNumber: 311,
                        columnNumber: 9
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(ScannerCorners, {}, void 0, false, {
                        fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                        lineNumber: 314,
                        columnNumber: 9
                    }, this),
                    displayDetections.map((d, i)=>/*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$framer$2d$motion$2f$dist$2f$es$2f$render$2f$components$2f$motion$2f$proxy$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__["motion"].div, {
                            layout: true,
                            initial: {
                                opacity: 0,
                                scale: 0.96
                            },
                            animate: {
                                opacity: 1,
                                scale: 1
                            },
                            transition: {
                                duration: 0.16
                            },
                            className: "absolute border-2 border-[#B8481E] rounded-sm bg-[#B8481E]/10",
                            style: {
                                left: `${d.box[0] / videoSize.width * 100}%`,
                                top: `${d.box[1] / videoSize.height * 100}%`,
                                width: `${(d.box[2] - d.box[0]) / videoSize.width * 100}%`,
                                height: `${(d.box[3] - d.box[1]) / videoSize.height * 100}%`
                            },
                            children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$framer$2d$motion$2f$dist$2f$es$2f$render$2f$components$2f$motion$2f$proxy$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__["motion"].span, {
                                initial: {
                                    opacity: 0,
                                    y: 4
                                },
                                animate: {
                                    opacity: 1,
                                    y: 0
                                },
                                transition: {
                                    duration: 0.18
                                },
                                className: "absolute -top-6 left-0 bg-[#F7F4EC] text-[#1C1A16] text-[10px] px-1.5 py-0.5 rounded-sm font-hand font-bold tracking-tight border border-[#1C1A16]/40",
                                children: [
                                    d.class.replace("GHS_Symbol_", ""),
                                    " · ",
                                    Math.round(d.confidence * 100),
                                    "%"
                                ]
                            }, void 0, true, {
                                fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                                lineNumber: 331,
                                columnNumber: 13
                            }, this)
                        }, `${d.class}-${i}`, false, {
                            fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                            lineNumber: 317,
                            columnNumber: 11
                        }, this)),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$framer$2d$motion$2f$dist$2f$es$2f$components$2f$AnimatePresence$2f$index$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__["AnimatePresence"], {
                        children: captureSuccess && /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$framer$2d$motion$2f$dist$2f$es$2f$render$2f$components$2f$motion$2f$proxy$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__["motion"].div, {
                            initial: {
                                opacity: 0,
                                scale: 0.96
                            },
                            animate: {
                                opacity: 1,
                                scale: 1
                            },
                            exit: {
                                opacity: 0,
                                scale: 0.98
                            },
                            className: "absolute inset-0 flex items-center justify-center bg-[#1C1A16]/70 backdrop-blur-[2px]",
                            children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$framer$2d$motion$2f$dist$2f$es$2f$render$2f$components$2f$motion$2f$proxy$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__["motion"].div, {
                                initial: {
                                    scale: 0.72
                                },
                                animate: {
                                    scale: [
                                        0.72,
                                        1.02,
                                        1
                                    ]
                                },
                                transition: {
                                    duration: 0.45,
                                    ease: "easeOut"
                                },
                                className: "relative text-center px-5",
                                children: [
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                        className: "mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full border-2 border-dashed border-[#F7F4EC]/60 bg-[#3D6B4F]/20",
                                        children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$lucide$2d$react$2f$dist$2f$esm$2f$icons$2f$circle$2d$check$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$export__default__as__CheckCircle2$3e$__["CheckCircle2"], {
                                            className: "text-[#7CB98E]",
                                            size: 28
                                        }, void 0, false, {
                                            fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                                            lineNumber: 357,
                                            columnNumber: 19
                                        }, this)
                                    }, void 0, false, {
                                        fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                                        lineNumber: 356,
                                        columnNumber: 17
                                    }, this),
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                        className: "font-display text-base font-bold text-[#F7F4EC]",
                                        children: "Pictogram detected"
                                    }, void 0, false, {
                                        fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                                        lineNumber: 359,
                                        columnNumber: 17
                                    }, this),
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                        className: "mt-1 text-sm text-[#F7F4EC]/70 font-hand",
                                        children: captureStatus
                                    }, void 0, false, {
                                        fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                                        lineNumber: 360,
                                        columnNumber: 17
                                    }, this)
                                ]
                            }, void 0, true, {
                                fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                                lineNumber: 350,
                                columnNumber: 15
                            }, this)
                        }, void 0, false, {
                            fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                            lineNumber: 344,
                            columnNumber: 13
                        }, this)
                    }, void 0, false, {
                        fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                        lineNumber: 342,
                        columnNumber: 9
                    }, this),
                    !ready && !error && /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                        className: "absolute inset-0 flex items-center justify-center text-[#F7F4EC]/80 text-sm gap-2",
                        children: [
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$lucide$2d$react$2f$dist$2f$esm$2f$icons$2f$loader$2d$circle$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$export__default__as__Loader2$3e$__["Loader2"], {
                                className: "animate-spin",
                                size: 16
                            }, void 0, false, {
                                fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                                lineNumber: 368,
                                columnNumber: 13
                            }, this),
                            " Starting camera..."
                        ]
                    }, void 0, true, {
                        fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                        lineNumber: 367,
                        columnNumber: 11
                    }, this)
                ]
            }, void 0, true, {
                fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                lineNumber: 302,
                columnNumber: 7
            }, this),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("canvas", {
                ref: canvasRef,
                className: "hidden"
            }, void 0, false, {
                fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                lineNumber: 373,
                columnNumber: 7
            }, this),
            error && /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                className: "text-[#B8481E] text-sm mt-2 font-hand",
                children: error
            }, void 0, false, {
                fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                lineNumber: 376,
                columnNumber: 9
            }, this),
            modelProgress !== null && !error && /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                className: "mt-3",
                children: [
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                        className: "text-[#1C1A16]/70 text-xs font-hand mb-1",
                        children: [
                            "Downloading detection model",
                            modelProgress > 0 ? ` · ${modelProgress}%` : "…"
                        ]
                    }, void 0, true, {
                        fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                        lineNumber: 381,
                        columnNumber: 11
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                        className: "h-1.5 w-full rounded-full bg-[#1C1A16]/10 overflow-hidden",
                        children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$framer$2d$motion$2f$dist$2f$es$2f$render$2f$components$2f$motion$2f$proxy$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__["motion"].div, {
                            className: "h-full bg-[#B8481E]",
                            animate: {
                                width: `${Math.max(modelProgress, 4)}%`
                            },
                            transition: {
                                ease: "easeOut"
                            }
                        }, void 0, false, {
                            fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                            lineNumber: 385,
                            columnNumber: 13
                        }, this)
                    }, void 0, false, {
                        fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                        lineNumber: 384,
                        columnNumber: 11
                    }, this)
                ]
            }, void 0, true, {
                fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                lineNumber: 380,
                columnNumber: 9
            }, this),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("button", {
                onClick: handleCapture,
                disabled: !ready || scanning || modelProgress !== null,
                className: "w-full mt-4 inline-flex items-center justify-center gap-2 rounded-md bg-[#1C1A16] text-[#F7F4EC] px-6 py-3.5 font-medium text-sm hover:bg-[#3A362E] disabled:opacity-50 disabled:cursor-not-allowed transition-colors",
                children: scanning ? /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["Fragment"], {
                    children: [
                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$lucide$2d$react$2f$dist$2f$esm$2f$icons$2f$loader$2d$circle$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$export__default__as__Loader2$3e$__["Loader2"], {
                            className: "animate-spin",
                            size: 16
                        }, void 0, false, {
                            fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                            lineNumber: 401,
                            columnNumber: 13
                        }, this),
                        " ",
                        captureStatus || "Analyzing..."
                    ]
                }, void 0, true, {
                    fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                    lineNumber: 400,
                    columnNumber: 11
                }, this) : modelProgress !== null ? /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["Fragment"], {
                    children: [
                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$lucide$2d$react$2f$dist$2f$esm$2f$icons$2f$loader$2d$circle$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$export__default__as__Loader2$3e$__["Loader2"], {
                            className: "animate-spin",
                            size: 16
                        }, void 0, false, {
                            fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                            lineNumber: 405,
                            columnNumber: 13
                        }, this),
                        " Loading model..."
                    ]
                }, void 0, true, {
                    fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                    lineNumber: 404,
                    columnNumber: 11
                }, this) : /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["Fragment"], {
                    children: [
                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$lucide$2d$react$2f$dist$2f$esm$2f$icons$2f$scan$2d$search$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$export__default__as__ScanSearch$3e$__["ScanSearch"], {
                            size: 16
                        }, void 0, false, {
                            fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                            lineNumber: 409,
                            columnNumber: 13
                        }, this),
                        " Scan product"
                    ]
                }, void 0, true, {
                    fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                    lineNumber: 408,
                    columnNumber: 11
                }, this)
            }, void 0, false, {
                fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                lineNumber: 394,
                columnNumber: 7
            }, this)
        ]
    }, void 0, true, {
        fileName: "[project]/frontend/src/components/GHSScanner.tsx",
        lineNumber: 296,
        columnNumber: 5
    }, this);
}
_s(GHSScanner, "zO11RzgczY86ROwo+tpi8sxLnL4=");
_c = GHSScanner;
/** Hand-drawn corner brackets for the viewfinder, drawn as SVG ink strokes. */ function ScannerCorners() {
    const stroke = "#F7F4EC";
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("svg", {
        className: "pointer-events-none absolute inset-3 w-[calc(100%-1.5rem)] h-[calc(100%-1.5rem)] opacity-70",
        viewBox: "0 0 100 100",
        preserveAspectRatio: "none",
        children: [
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                d: "M2 16 V4 C2 2.5 3 2 4 2 H16",
                fill: "none",
                stroke: stroke,
                strokeWidth: "1.6",
                strokeLinecap: "round",
                vectorEffect: "non-scaling-stroke"
            }, void 0, false, {
                fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                lineNumber: 426,
                columnNumber: 7
            }, this),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                d: "M84 2 H96 C97.5 2 98 3 98 4 V16",
                fill: "none",
                stroke: stroke,
                strokeWidth: "1.6",
                strokeLinecap: "round",
                vectorEffect: "non-scaling-stroke"
            }, void 0, false, {
                fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                lineNumber: 427,
                columnNumber: 7
            }, this),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                d: "M98 84 V96 C98 97.5 97 98 96 98 H84",
                fill: "none",
                stroke: stroke,
                strokeWidth: "1.6",
                strokeLinecap: "round",
                vectorEffect: "non-scaling-stroke"
            }, void 0, false, {
                fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                lineNumber: 428,
                columnNumber: 7
            }, this),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                d: "M16 98 H4 C2.5 98 2 97 2 96 V84",
                fill: "none",
                stroke: stroke,
                strokeWidth: "1.6",
                strokeLinecap: "round",
                vectorEffect: "non-scaling-stroke"
            }, void 0, false, {
                fileName: "[project]/frontend/src/components/GHSScanner.tsx",
                lineNumber: 429,
                columnNumber: 7
            }, this)
        ]
    }, void 0, true, {
        fileName: "[project]/frontend/src/components/GHSScanner.tsx",
        lineNumber: 421,
        columnNumber: 5
    }, this);
}
_c1 = ScannerCorners;
var _c, _c1;
__turbopack_context__.k.register(_c, "GHSScanner");
__turbopack_context__.k.register(_c1, "ScannerCorners");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/frontend/src/components/ui/card.tsx [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "Card",
    ()=>Card,
    "CardContent",
    ()=>CardContent,
    "CardDescription",
    ()=>CardDescription,
    "CardHeader",
    ()=>CardHeader,
    "CardTitle",
    ()=>CardTitle
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/node_modules/next/dist/compiled/react/jsx-dev-runtime.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/node_modules/next/dist/compiled/react/index.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$lib$2f$utils$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/src/lib/utils.ts [app-client] (ecmascript)");
;
;
;
const Card = /*#__PURE__*/ __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["forwardRef"](_c = ({ className, ...props }, ref)=>/*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
        ref: ref,
        className: (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$lib$2f$utils$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["cn"])("rounded-xl border border-white/10 bg-white/[0.03] backdrop-blur-sm text-paper shadow-[0_1px_0_0_rgba(255,255,255,0.05)_inset]", className),
        ...props
    }, void 0, false, {
        fileName: "[project]/frontend/src/components/ui/card.tsx",
        lineNumber: 6,
        columnNumber: 5
    }, ("TURBOPACK compile-time value", void 0)));
_c1 = Card;
Card.displayName = "Card";
const CardHeader = /*#__PURE__*/ __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["forwardRef"](_c2 = ({ className, ...props }, ref)=>/*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
        ref: ref,
        className: (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$lib$2f$utils$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["cn"])("flex flex-col gap-1.5 p-5", className),
        ...props
    }, void 0, false, {
        fileName: "[project]/frontend/src/components/ui/card.tsx",
        lineNumber: 20,
        columnNumber: 5
    }, ("TURBOPACK compile-time value", void 0)));
_c3 = CardHeader;
CardHeader.displayName = "CardHeader";
const CardTitle = /*#__PURE__*/ __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["forwardRef"](_c4 = ({ className, ...props }, ref)=>/*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("h3", {
        ref: ref,
        className: (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$lib$2f$utils$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["cn"])("font-display font-bold tracking-tight text-base", className),
        ...props
    }, void 0, false, {
        fileName: "[project]/frontend/src/components/ui/card.tsx",
        lineNumber: 27,
        columnNumber: 5
    }, ("TURBOPACK compile-time value", void 0)));
_c5 = CardTitle;
CardTitle.displayName = "CardTitle";
const CardDescription = /*#__PURE__*/ __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["forwardRef"](_c6 = ({ className, ...props }, ref)=>/*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
        ref: ref,
        className: (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$lib$2f$utils$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["cn"])("text-sm text-steel", className),
        ...props
    }, void 0, false, {
        fileName: "[project]/frontend/src/components/ui/card.tsx",
        lineNumber: 34,
        columnNumber: 5
    }, ("TURBOPACK compile-time value", void 0)));
_c7 = CardDescription;
CardDescription.displayName = "CardDescription";
const CardContent = /*#__PURE__*/ __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["forwardRef"](_c8 = ({ className, ...props }, ref)=>/*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
        ref: ref,
        className: (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$lib$2f$utils$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["cn"])("p-5 pt-0", className),
        ...props
    }, void 0, false, {
        fileName: "[project]/frontend/src/components/ui/card.tsx",
        lineNumber: 40,
        columnNumber: 37
    }, ("TURBOPACK compile-time value", void 0)));
_c9 = CardContent;
CardContent.displayName = "CardContent";
;
var _c, _c1, _c2, _c3, _c4, _c5, _c6, _c7, _c8, _c9;
__turbopack_context__.k.register(_c, "Card$React.forwardRef");
__turbopack_context__.k.register(_c1, "Card");
__turbopack_context__.k.register(_c2, "CardHeader$React.forwardRef");
__turbopack_context__.k.register(_c3, "CardHeader");
__turbopack_context__.k.register(_c4, "CardTitle$React.forwardRef");
__turbopack_context__.k.register(_c5, "CardTitle");
__turbopack_context__.k.register(_c6, "CardDescription$React.forwardRef");
__turbopack_context__.k.register(_c7, "CardDescription");
__turbopack_context__.k.register(_c8, "CardContent$React.forwardRef");
__turbopack_context__.k.register(_c9, "CardContent");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/frontend/src/components/ui/input.tsx [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "Badge",
    ()=>Badge,
    "Input",
    ()=>Input,
    "Textarea",
    ()=>Textarea,
    "badgeVariants",
    ()=>badgeVariants
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/node_modules/next/dist/compiled/react/jsx-dev-runtime.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/node_modules/next/dist/compiled/react/index.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$class$2d$variance$2d$authority$2f$dist$2f$index$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/node_modules/class-variance-authority/dist/index.mjs [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$lib$2f$utils$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/src/lib/utils.ts [app-client] (ecmascript)");
;
;
;
;
const Input = /*#__PURE__*/ __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["forwardRef"](_c = ({ className, ...props }, ref)=>/*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("input", {
        ref: ref,
        className: (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$lib$2f$utils$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["cn"])("flex h-11 w-full rounded-md border border-white/10 bg-white/[0.03] px-3.5 text-sm text-paper placeholder:text-steel focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-hazard focus-visible:border-hazard/50 transition-colors", className),
        ...props
    }, void 0, false, {
        fileName: "[project]/frontend/src/components/ui/input.tsx",
        lineNumber: 7,
        columnNumber: 5
    }, ("TURBOPACK compile-time value", void 0)));
_c1 = Input;
Input.displayName = "Input";
const Textarea = /*#__PURE__*/ __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["forwardRef"](_c2 = ({ className, ...props }, ref)=>/*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("textarea", {
        ref: ref,
        className: (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$lib$2f$utils$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["cn"])("flex w-full rounded-md border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-paper placeholder:text-steel focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-hazard focus-visible:border-hazard/50 transition-colors", className),
        ...props
    }, void 0, false, {
        fileName: "[project]/frontend/src/components/ui/input.tsx",
        lineNumber: 21,
        columnNumber: 5
    }, ("TURBOPACK compile-time value", void 0)));
_c3 = Textarea;
Textarea.displayName = "Textarea";
const badgeVariants = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$class$2d$variance$2d$authority$2f$dist$2f$index$2e$mjs__$5b$app$2d$client$5d$__$28$ecmascript$29$__["cva"])("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-display font-medium", {
    variants: {
        variant: {
            default: "border-hazard/30 bg-hazard/10 text-hazard",
            danger: "border-corrosive/40 bg-corrosive/10 text-corrosive",
            safe: "border-safe/40 bg-safe/10 text-safe",
            muted: "border-white/10 bg-white/[0.03] text-steel"
        }
    },
    defaultVariants: {
        variant: "default"
    }
});
function Badge({ className, variant, ...props }) {
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
        className: (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$lib$2f$utils$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["cn"])(badgeVariants({
            variant
        }), className),
        ...props
    }, void 0, false, {
        fileName: "[project]/frontend/src/components/ui/input.tsx",
        lineNumber: 53,
        columnNumber: 10
    }, this);
}
_c4 = Badge;
;
var _c, _c1, _c2, _c3, _c4;
__turbopack_context__.k.register(_c, "Input$React.forwardRef");
__turbopack_context__.k.register(_c1, "Input");
__turbopack_context__.k.register(_c2, "Textarea$React.forwardRef");
__turbopack_context__.k.register(_c3, "Textarea");
__turbopack_context__.k.register(_c4, "Badge");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/frontend/src/lib/ocr/extractText.ts [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "extractText",
    ()=>extractText,
    "terminateOCR",
    ()=>terminateOCR
]);
/**
 * Client-side OCR (Tesseract.js) for reading product name/text off labels
 * in Household mode, so we can query PubChem by name in addition to the
 * GHS pictogram classes.
 *
 * IMPORTANT: OCR accuracy on real-world product labels varies a lot with
 * lighting, angle, and font — it will NOT be perfect. We surface a
 * confidence score and always let the user edit the extracted text
 * before it's used, rather than pretending it's always correct.
 */ var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$tesseract$2e$js$2f$src$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/node_modules/tesseract.js/src/index.js [app-client] (ecmascript)");
;
let workerPromise = null;
async function getWorker() {
    if (!workerPromise) {
        workerPromise = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$tesseract$2e$js$2f$src$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["createWorker"])("eng+ind"); // English + Indonesian labels
    }
    return workerPromise;
}
async function extractText(source) {
    const worker = await getWorker();
    const { data: { text, confidence } } = await worker.recognize(source);
    return {
        text: text.trim(),
        confidence
    };
}
async function terminateOCR() {
    if (workerPromise) {
        const worker = await workerPromise;
        await worker.terminate();
        workerPromise = null;
    }
}
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/frontend/src/lib/onnx/inference.ts [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

/**
 * Client-side GHS pictogram detection using onnxruntime-web.
 *
 * IMPORTANT: onnxruntime-web is loaded via a <script> tag from CDN (see
 * app/layout.tsx), NOT imported as an npm module. Its bundle ships
 * pre-minified .mjs worker/threading loader files that use `import.meta`
 * in a way that breaks Next.js's webpack build when pulled into the
 * module graph — this is a known incompatibility, not something fixable
 * with a webpack rule tweak (tried three approaches; the CDN script tag
 * is what the ONNX Runtime team itself recommends for bundlers with this
 * problem). We only need the TYPES from the package, which `import type`
 * erases completely at compile time — it never reaches webpack.
 *
 * Model: best.onnx (YOLOv8, exported without built-in NMS)
 *   input:  images [1,3,640,640]
 *   output: output0 [1,13,8400]  → 4 box coords + 9 class scores per anchor
 */ __turbopack_context__.s([
    "GHS_CLASSES",
    ()=>GHS_CLASSES,
    "detectGHS",
    ()=>detectGHS,
    "getSession",
    ()=>getSession
]);
function getOrt() {
    if (("TURBOPACK compile-time value", "object") === "undefined" || !window.ort) {
        throw new Error("onnxruntime-web hasn't loaded yet. Make sure the CDN <Script> tag in " + "app/layout.tsx has finished loading before calling detectGHS().");
    }
    return window.ort;
}
const GHS_CLASSES = [
    "GHS_Symbol_CORROSION",
    "GHS_Symbol_ENVIRONMENT",
    "GHS_Symbol_EXCLAMATION_MARK",
    "GHS_Symbol_EXPLODING_BOMB",
    "GHS_Symbol_FLAME",
    "GHS_Symbol_FLAME_OVER_CIRCLE",
    "GHS_Symbol_GAS_CYLINDER",
    "GHS_Symbol_HEALTH_HAZARD",
    "GHS_Symbol_SKULL_AND_CROSSBONES"
];
const MODEL_URL = "/models/ghs-detector.int8.onnx";
const INPUT_SIZE = 640;
let sessionPromise = null;
/**
 * Fetches the model with byte-level progress reporting. The browser's own
 * HTTP/service-worker cache still applies (see public/sw.js — it caches
 * this response after the first successful fetch), so onProgress will
 * usually fire once quickly on repeat visits instead of taking real time.
 */ async function fetchModelWithProgress(url, onProgress) {
    const res = await fetch(url);
    if (!res.ok || !res.body) {
        throw new Error(`Failed to download detection model (HTTP ${res.status}).`);
    }
    const total = Number(res.headers.get("content-length") ?? 0);
    const reader = res.body.getReader();
    const chunks = [];
    let loaded = 0;
    for(;;){
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        loaded += value.byteLength;
        onProgress?.({
            loaded,
            total
        });
    }
    const buffer = new Uint8Array(loaded);
    let offset = 0;
    for (const chunk of chunks){
        buffer.set(chunk, offset);
        offset += chunk.byteLength;
    }
    return buffer.buffer;
}
function getSession(onProgress) {
    if (!sessionPromise) {
        const ort = getOrt();
        ort.env.wasm.wasmPaths = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.19.2/dist/";
        sessionPromise = fetchModelWithProgress(MODEL_URL, onProgress).then((buf)=>ort.InferenceSession.create(new Uint8Array(buf), {
                executionProviders: [
                    "webgpu",
                    "wasm"
                ],
                graphOptimizationLevel: "all"
            }));
    }
    // TypeScript now knows sessionPromise is not null here
    return sessionPromise;
}
/** Resizes image into a 640x640 letterboxed canvas, normalizes to [0,1], NCHW layout. */ function letterboxAndNormalize(img) {
    const srcW = "videoWidth" in img ? img.videoWidth : img.naturalWidth;
    const srcH = "videoHeight" in img ? img.videoHeight : img.naturalHeight;
    const scale = Math.min(INPUT_SIZE / srcW, INPUT_SIZE / srcH);
    const newW = Math.round(srcW * scale);
    const newH = Math.round(srcH * scale);
    const padX = Math.floor((INPUT_SIZE - newW) / 2);
    const padY = Math.floor((INPUT_SIZE - newH) / 2);
    const canvas = document.createElement("canvas");
    canvas.width = INPUT_SIZE;
    canvas.height = INPUT_SIZE;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "rgb(114,114,114)"; // standard YOLO letterbox pad color
    ctx.fillRect(0, 0, INPUT_SIZE, INPUT_SIZE);
    ctx.drawImage(img, padX, padY, newW, newH);
    const imageData = ctx.getImageData(0, 0, INPUT_SIZE, INPUT_SIZE).data;
    const chw = new Float32Array(3 * INPUT_SIZE * INPUT_SIZE);
    const plane = INPUT_SIZE * INPUT_SIZE;
    for(let i = 0; i < plane; i++){
        chw[i] = imageData[i * 4] / 255; // R
        chw[plane + i] = imageData[i * 4 + 1] / 255; // G
        chw[2 * plane + i] = imageData[i * 4 + 2] / 255; // B
    }
    return {
        data: chw,
        scale,
        padX,
        padY
    };
}
function iou(a, b) {
    const [ax1, ay1, ax2, ay2] = a;
    const [bx1, by1, bx2, by2] = b;
    const interX1 = Math.max(ax1, bx1);
    const interY1 = Math.max(ay1, by1);
    const interX2 = Math.min(ax2, bx2);
    const interY2 = Math.min(ay2, by2);
    const interArea = Math.max(0, interX2 - interX1) * Math.max(0, interY2 - interY1);
    const areaA = (ax2 - ax1) * (ay2 - ay1);
    const areaB = (bx2 - bx1) * (by2 - by1);
    return interArea / (areaA + areaB - interArea + 1e-9);
}
/** Manual NMS since the model was exported with nms=False. */ function nonMaxSuppression(dets, iouThreshold = 0.45) {
    const sorted = [
        ...dets
    ].sort((a, b)=>b.confidence - a.confidence);
    const kept = [];
    while(sorted.length){
        const best = sorted.shift();
        kept.push(best);
        for(let i = sorted.length - 1; i >= 0; i--){
            if (sorted[i].class === best.class && iou(best.box, sorted[i].box) > iouThreshold) {
                sorted.splice(i, 1);
            }
        }
    }
    return kept;
}
async function detectGHS(img, opts = {}) {
    const { confidenceThreshold = 0.35, iouThreshold = 0.45 } = opts;
    const ort = getOrt();
    const session = await getSession();
    const { data, scale, padX, padY } = letterboxAndNormalize(img);
    const tensor = new ort.Tensor("float32", data, [
        1,
        3,
        INPUT_SIZE,
        INPUT_SIZE
    ]);
    const outputs = await session.run({
        [session.inputNames[0]]: tensor
    });
    const output = outputs[session.outputNames[0]]; // [1,13,8400]
    const raw = output.data;
    const numAnchors = output.dims[2]; // 8400
    const numAttrs = output.dims[1]; // 13 (4 box + 9 classes)
    const numClasses = numAttrs - 4;
    const candidates = [];
    for(let a = 0; a < numAnchors; a++){
        // output is [1, attrs, anchors] — attrs are the OUTER stride, so index as attrs*numAnchors + a
        let bestClass = -1;
        let bestScore = -Infinity;
        for(let c = 0; c < numClasses; c++){
            const score = raw[(4 + c) * numAnchors + a];
            if (score > bestScore) {
                bestScore = score;
                bestClass = c;
            }
        }
        if (bestScore < confidenceThreshold) continue;
        const cx = raw[0 * numAnchors + a];
        const cy = raw[1 * numAnchors + a];
        const w = raw[2 * numAnchors + a];
        const h = raw[3 * numAnchors + a];
        // Map from letterboxed 640x640 space back to original image pixels
        const x1 = (cx - w / 2 - padX) / scale;
        const y1 = (cy - h / 2 - padY) / scale;
        const x2 = (cx + w / 2 - padX) / scale;
        const y2 = (cy + h / 2 - padY) / scale;
        candidates.push({
            class: GHS_CLASSES[bestClass],
            confidence: bestScore,
            box: [
                x1,
                y1,
                x2,
                y2
            ]
        });
    }
    return nonMaxSuppression(candidates, iouThreshold);
}
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
]);

//# sourceMappingURL=frontend_src_1js5xz-._.js.map