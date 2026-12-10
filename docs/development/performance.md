# Performance Optimization Guide

## Overview
Comprehensive performance optimizations implemented for seamless Railway deployment and optimal user experience.

## Frontend Optimizations

### 1. Next.js Configuration (`next.config.ts`)
- **Compression**: Enabled gzip compression for all responses
- **Image Optimization**: 
  - AVIF and WebP format support
  - Responsive image sizes for all devices
  - Minimum cache TTL of 60 seconds
- **Code Splitting**: 
  - Vendor chunk separation
  - UI components isolated chunk
  - Common chunk for reused code
- **Tree Shaking**: Optimized package imports for lucide-react and framer-motion
- **Minification**: SWC minifier enabled with console.log removal in production
- **Headers**: Security and caching headers configured

### 2. Service Worker (`public/sw.js`)
- **Pages (navigation)**: network-first, cache only as an offline fallback, so users always get the latest deploy
- **`/_next/static/*`**: cache-first (hashed file names never change)
- **`/models/*` and the onnxruntime-web CDN files**: cache-first in `chemsafe-assets-v1`, a cache that survives deploys. Bump the `-v1` when a model file is replaced under the same name
- **Other same-origin files**: stale-while-revalidate
- **Not cached**: the FastAPI backend (API, MJPEG, SSE, WebSocket) and Supabase
- The GHS model is **not** precached: it downloads the first time the scanner opens, not for every visitor of every page
- `scripts/inject-sw-version.js` (prebuild) rewrites the `SW_VERSION` line on every build; keep `'__SW_VERSION__'` in the committed file

### 3. Performance Utilities (`lib/performance.ts`)
- **Debounce/Throttle**: Optimized event handlers
- **Device Detection**: Adaptive quality based on device capabilities
- **Network Awareness**: Quality adjustment based on connection speed
- **API Caching**: 5-minute TTL cache for API responses
- **Request Batching**: Multiple requests batched automatically
- **Animation Optimization**: Reduced motion support, adaptive durations

### 4. Component-Level Optimizations

#### GHS Scanner (`lib/onnx/inference.ts`, `components/GHSScanner.tsx`)
- WebGPU devices load `ort.webgpu.min.js` with the **fp16** model; everything else loads `ort.min.js` with the **int8** model (WebGPU has no `ConvInteger` kernel). If the WebGPU session fails, it falls back to WASM automatically. Note: the plain `ort.min.js` bundle does not contain WebGPU at all.
- One canvas and one input buffer are reused across inferences
- Boxes update once per preview result and glide via a CSS transition (no 60 fps `setState` loop)
- Preview inference pauses while the tab is hidden

#### PPE Monitoring (`lib/ppe/`)
- `useDetectionSocket`: one frame in flight (the next frame is sent once the previous result arrives), capped by `NEXT_PUBLIC_PPE_MAX_FPS` (default 10). Pauses while the tab is hidden, reconnects with a fresh token, and falls back to HTTP `/camera/detect-frame` after 3 WebSocket failures
- `overlay.ts`: canvas overlay with IoU-based box tracking, time-based easing, ResizeObserver sizing, and a rAF loop that stops when nothing is moving
- React state receives at most ~4 updates/s (`useThrottledState`); every result goes to the canvas directly
- IP cameras: detections arrive over SSE (`/camera/station/{id}/events`), falling back to polling `/latest` every 1 s

### 5. Image Optimizations
- Lazy loading for all images
- Responsive images with srcset
- AVIF/WebP with fallback
- Blur placeholders for better perceived performance

### 6. Code Splitting
```
vendor.js      - Third-party libraries
common.js      - Shared components
ui.js          - UI component library
page-specific  - Route-specific code
```

## Backend Optimizations

### 1. FastAPI Performance
```python
# Add to main.py
from fastapi.middleware.gzip import GZipMiddleware
app.add_middleware(GZipMiddleware, minimum_size=1000)
```

### 2. Database Query Optimization
- Supabase RLS policies optimized
- Indexed columns for frequent queries
- Connection pooling enabled
- Query result caching

### 3. PPE Detection Performance

**Engine** (`ppe_engine.py`): `PPE_ENGINE=auto` uses OpenVINO (`openvino_assets/ppe.xml`) when it is available, otherwise ONNX Runtime with the FP32 model. All inference runs on a single dedicated thread pool (`PPE_INFER_WORKERS`, default 1), so several cameras queue for the CPU instead of fighting over it. The model is warmed up at startup, and `/health` reports `ppe_engine`.

**Pipeline**:
- IP camera: a reader thread keeps only the newest frame; a separate detection loop runs on the raw array (no JPEG round-trip); MJPEG is encoded lazily, downscaled to `MJPEG_MAX_WIDTH`. The video no longer freezes while the model runs.
- Device camera: WebSocket `/camera/station/{id}/ws` (keep-latest, no backlog). `/detect-frame` remains as a fallback.
- `ppe_events` is written only on a debounced compliant/violation transition (`ViolationDebouncer`), never once per frame.

**Measured** (Intel i5-8259U, 640x480 JPEG, `backend/tools/bench_ppe.py`):

| | Before | After |
|---|---|---|
| One frame, end-to-end (`detect()`, p50) | 287 ms (PIL + ORT quant, 2 threads) | 120 ms (cv2 + OpenVINO) |
| Device-camera detection rate | 0.5 fps (POST every 2 s) | ~6 fps (WebSocket, ack-based) |
| IP camera video during inference | frozen | continuous |

The model is YOLO11 with its shapes fixed at 640x640 (the IR cannot be reshaped). The next large gain needs a re-export from `best.pt` at `imgsz=416/480`, or INT8 static quantization with real calibration frames (`openvino_assets/convert_ppe_int8.py`).

Run `cd backend && venv/bin/python tools/bench_ppe.py --images <dir of real JPEGs>` on the deploy machine to compare engines and thread counts.

## Railway Deployment Optimizations

### 1. Environment Variables
```bash
# Frontend (.env.production)
NEXT_PUBLIC_API_URL=https://your-backend.railway.app
NODE_ENV=production
NEXT_TELEMETRY_DISABLED=1

# Backend (.env) - keep ONE uvicorn worker: camera monitors live in memory
PPE_ENGINE=auto               # auto | openvino | onnx
PPE_ONNX_MODEL=fp32           # fp32 | quant (ORT only)
PPE_INFER_WORKERS=1           # parallel inferences across all cameras
OV_NUM_THREADS=               # OpenVINO threads per inference (empty = all cores)
ORT_INTRA_OP_THREADS=2        # ONNX Runtime threads per inference
COMPLIANCE_CHECK_INTERVAL_S=0.2   # min gap between model runs per IP camera
MJPEG_MAX_WIDTH=960
MJPEG_MAX_FPS=15
PPE_MIN_FRAME_INTERVAL_S=0    # optional rate cap for the worker WebSocket
```

### 2. Build Optimizations
```json
// package.json
{
  "scripts": {
    "build": "next build",
    "start": "next start -p $PORT"
  }
}
```

### 3. Railway Configuration
```json
// railway.json (if needed)
{
  "build": {
    "builder": "NIXPACKS"
  },
  "deploy": {
    "numReplicas": 1,
    "sleepApplication": false,
    "restartPolicyType": "ON_FAILURE",
    "restartPolicyMaxRetries": 10
  }
}
```

## Performance Metrics

### Target Metrics
- **First Contentful Paint (FCP)**: < 1.8s
- **Largest Contentful Paint (LCP)**: < 2.5s
- **Time to Interactive (TTI)**: < 3.8s
- **Cumulative Layout Shift (CLS)**: < 0.1
- **First Input Delay (FID)**: < 100ms

### Monitoring
```typescript
// Add to app/layout.tsx
import { monitorWebVitals } from '@/lib/performance';

export default function RootLayout() {
  useEffect(() => {
    monitorWebVitals();
  }, []);
  // ...
}
```

## Best Practices

### 1. Images
- Always use Next.js Image component
- Provide width and height to prevent CLS
- Use appropriate image formats (AVIF > WebP > JPEG)
- Lazy load below-the-fold images

### 2. Fonts
- Use system fonts or font-display: swap
- Preload critical fonts
- Subset fonts to include only used characters

### 3. JavaScript
- Use dynamic imports for large components
- Implement code splitting at route level
- Minimize third-party scripts
- Use React.memo() for expensive components

### 4. CSS
- Use CSS-in-JS with SSR support
- Minimize unused CSS
- Use CSS containment for complex layouts
- Avoid layout thrashing

### 5. Network
- Enable HTTP/2 or HTTP/3
- Use CDN for static assets
- Implement proper caching headers
- Minimize API calls with batching

### 6. Animations
- Use CSS transforms and opacity only
- Avoid animating layout properties
- Use will-change sparingly
- Respect prefers-reduced-motion

## Testing Performance

### 1. Lighthouse Audit
```bash
npm install -g lighthouse
lighthouse https://your-app.com --view
```

### 2. WebPageTest
Visit: https://www.webpagetest.org/
- Test from multiple locations
- Compare with competitors
- Analyze waterfall charts

### 3. Chrome DevTools
- Performance tab for profiling
- Coverage tab for unused code
- Network tab for request analysis
- Lighthouse tab for audits

### 4. Real User Monitoring
```typescript
// Add Web Vitals reporting
import { getCLS, getFID, getFCP, getLCP, getTTFB } from 'web-vitals';

function sendToAnalytics(metric) {
  // Send to your analytics endpoint
  console.log(metric);
}

getCLS(sendToAnalytics);
getFID(sendToAnalytics);
getFCP(sendToAnalytics);
getLCP(sendToAnalytics);
getTTFB(sendToAnalytics);
```

## Troubleshooting

### High Bundle Size
1. Analyze bundle: `npm run build -- --analyze`
2. Check for duplicate dependencies
3. Use dynamic imports for large components
4. Remove unused dependencies

### Slow Initial Load
1. Check network waterfall
2. Optimize critical rendering path
3. Defer non-critical JavaScript
4. Implement resource hints (preload, prefetch)

### Poor Runtime Performance
1. Use React DevTools Profiler
2. Identify unnecessary re-renders
3. Optimize expensive calculations
4. Use Web Workers for heavy tasks

### Railway-Specific Issues
1. Check Railway logs for errors
2. Monitor memory and CPU usage
3. Adjust worker count based on load
4. Enable Railway's health checks

## Additional Resources

- [Next.js Performance](https://nextjs.org/docs/advanced-features/measuring-performance)
- [Web.dev Performance](https://web.dev/performance/)
- [Railway Docs](https://docs.railway.app/)
- [FastAPI Performance](https://fastapi.tiangolo.com/deployment/concepts/)

## Performance Checklist

- [ ] Service Worker registered
- [ ] Images optimized (AVIF/WebP)
- [ ] Code splitting configured
- [ ] API responses cached
- [ ] Animations optimized
- [ ] Bundle size < 200KB (gzipped)
- [ ] Lighthouse score > 90
- [ ] Railway deployment optimized
- [ ] Database queries indexed
- [ ] Error boundaries implemented
- [ ] Loading states everywhere
- [ ] Prefetching critical data
- [ ] CDN configured for assets
- [ ] Monitoring setup complete

## Maintenance

### Weekly
- Check Railway metrics
- Review error logs
- Monitor performance metrics
- Update dependencies (security)

### Monthly
- Run Lighthouse audit
- Review bundle size
- Check for unused dependencies
- Optimize database queries

### Quarterly
- Full performance audit
- Review caching strategies
- Update optimization docs
- Benchmark against competitors
