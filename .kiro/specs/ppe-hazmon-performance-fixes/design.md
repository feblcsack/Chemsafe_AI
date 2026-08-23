# PPE & HazMon Performance Fixes - Technical Design

## Overview

This design addresses four critical performance and reliability bugs in the ChemSafe/GHS-Lens PPE monitoring system:

1. **Jittery bounding box animation** - Choppy visual rendering despite smooth video feed
2. **Worker session persistence** - Stale sessions remain after workers leave
3. **Missing PPE violation alerts** - Automated camera detection doesn't create worker alerts
4. **HazMon card layout issues** - 3D transform overflow and text truncation problems

The fixes target real-time monitoring reliability, data accuracy, and user experience quality while maintaining the system's performance under Railway's shared CPU constraints.

---

## Glossary

- **Bug_Condition (C)**: The condition that triggers buggy behavior
- **Property (P)**: The desired correct behavior for buggy inputs
- **Preservation**: Existing functionality that must remain unchanged
- **requestAnimationFrame (rAF)**: Browser API for 60fps animation loops
- **lerp**: Linear interpolation function for smooth transitions
- **DPR**: Device Pixel Ratio for high-resolution display rendering
- **Supabase Realtime**: PostgreSQL change data capture for real-time subscriptions
- **worker_zone_map**: Database table tracking active worker check-ins
- **ppe_events**: Database table logging PPE detection results
- **worker_alerts**: Database table for safety notifications sent to workers
- **tracking key**: Unique identifier for maintaining bounding box identity across frames
- **smoothing factor**: Value (0-1) controlling interpolation speed (0.2 = smooth but responsive)

---

## Bug Details

### Bug 1: Jittery Bounding Box Animation

The bug manifests when persons move more than 25 pixels between detection frames (every 1000ms). The `DeviceCameraStream` component creates new tracking keys instead of updating existing box positions, causing boxes to snap to new positions without smooth interpolation.

**Formal Specification:**
```
FUNCTION isBugCondition(input)
  INPUT: input of type {position_delta: number, tracking_key: string, detection_state: object}
  OUTPUT: boolean
  
  RETURN (
    input.position_delta > 25 OR 
    input.tracking_key_changed = TRUE OR
    input.detection_state = NULL OR
    input.detection_state_is_stale = TRUE
  )
END FUNCTION
```

**Root Causes:**
1. **Tracking Key Grid Too Fine**: Current 50px grid (`Math.round(box[0]/50)`) creates new keys for small movements
2. **Stale Closure Issue**: `startSmoothAnimation()` captures `detection` state at definition time, not current value
3. **Missing Fade-Out**: Disappeared objects immediately vanish instead of fading smoothly
4. **No Object Persistence**: No mechanism to maintain box identity when detection temporarily fails

### Examples

- **Small Movement**: Person at (400, 300) moves to (430, 300) → key changes from "Person-8-6" to "Person-9-6" → box snaps
- **Stale Data**: Animation loop references `detection` from 3 seconds ago while new data arrived
- **Person Turns**: Person rotates, detection temporarily fails → box disappears abruptly

---

### Bug 2: Worker Session Persistence After Checkout

The bug manifests when workers close the browser/app without clicking "Check Out". Their session record remains in `worker_zone_map` indefinitely with no `checked_out_at` timestamp, causing the admin dashboard to display them as "active" even after they've left.

**Formal Specification:**
```
FUNCTION isBugCondition(input)
  INPUT: input of type {worker_session: object, browser_state: string}
  OUTPUT: boolean
  
  RETURN (
    input.browser_state = "CLOSED_WITHOUT_CHECKOUT" OR
    input.worker_session.last_activity_age > TIMEOUT_THRESHOLD
  )
END FUNCTION
```

**Root Causes:**
1. **No Auto-Expiry Logic**: System never checks for stale sessions
2. **Hard DELETE Instead of Soft**: `checkOut()` performs hard DELETE, losing historical data
3. **No Last Activity Tracking**: No mechanism to detect inactive sessions
4. **Missing `checked_out_at` Column**: Table has no field to track checkout times

### Examples

- **Browser Close**: Worker closes tab → session stays in DB → admin sees "active" for hours
- **Network Disconnect**: Mobile app loses connection → no cleanup → stale session accumulates
- **Data Loss**: Manual checkout performs DELETE → session history lost for compliance reporting

---

### Bug 3: Missing PPE Violation Alerts in worker_alerts

The bug manifests when the PPE camera detection system identifies a violation through `/camera/detect-frame` endpoint. The system only writes to `ppe_events` table but not to `worker_alerts` table, so workers never receive notifications despite violations being detected.

**Formal Specification:**
```
FUNCTION isBugCondition(input)
  INPUT: input of type {detection_result: object, alert_source: string}
  OUTPUT: boolean
  
  RETURN (
    input.detection_result.compliance_status = "violation" AND
    input.alert_source = "AUTOMATED_CAMERA_DETECTION"
  )
END FUNCTION
```

**Root Causes:**
1. **Missing Alert Creation**: `/camera/detect-frame` endpoint only inserts into `ppe_events`, not `worker_alerts`
2. **No Rate Limiting**: Without throttling, same violation would create alert spam
3. **Realtime Not Enabled**: `worker_alerts` table may not have Supabase Realtime replication enabled
4. **Alert Payload Structure**: Need to define proper alert message format for PPE violations

### Examples

- **Violation Detected**: Camera detects missing helmet → `ppe_events` row created → `worker_alerts` empty → worker sees nothing
- **Manual vs Automated**: Admin sends manual alert via dashboard → works correctly → automated camera detection → doesn't work
- **Alert Spam Risk**: Same worker has missing helmet for 10 minutes → without rate limiting → 120+ alerts created

---

### Bug 4: HazMon Card Layout Issues

The bug manifests when HazMon card components are displayed with 3D perspective transforms or long text content on small screens. The cards may "leak" outside containers, text truncation appears awkward, and canvas elements may have misaligned bounding boxes.

**Formal Specification:**
```
FUNCTION isBugCondition(input)
  INPUT: input of type {viewport: object, content_length: number, transform_3d: boolean}
  OUTPUT: boolean
  
  RETURN (
    (input.viewport.width < 375 AND input.content_length > 50) OR
    (input.transform_3d = TRUE AND input.overflow_clipping = FALSE) OR
    (input.canvas_dpr_mismatch = TRUE)
  )
END FUNCTION
```

**Root Causes:**
1. **Missing Overflow Clipping**: `HazmonCardReveal` uses `perspective:1000` without `overflow-hidden` on parent
2. **Text Truncation on Small Screens**: `FooterStat` with `line-clamp-2` truncates awkwardly for long weakness/resistance text
3. **Canvas DPR Calculations**: Canvas sizing logic may not correctly account for device pixel ratio
4. **Bounding Box Coordinate Mapping**: Coordinate transformation from native video resolution to displayed canvas may be inaccurate

### Examples

- **Card Overflow**: 3D flip animation on mobile → card edge visible outside modal container
- **Text Cutoff**: "Certified explosive-rated storage, remote handling" → truncates mid-word with barely visible ellipsis
- **Blurry Canvas**: High DPR display (iPhone) → canvas sized incorrectly → blurry bounding boxes

---

## Expected Behavior

### 2.1 Smooth Bounding Box Animation

**Property: FOR ALL X WHERE isBugCondition(X), fixed system SHALL provide smooth visual interpolation**

2.1.1 WHEN a person moves any distance between detection frames THEN the system SHALL maintain consistent box tracking using a stable identifier with 100px grid tolerance

2.1.2 WHEN detection data updates arrive THEN the animation loop SHALL reference the current live detection state via useRef, not stale closure-captured values

2.1.3 WHEN bounding boxes transition between positions THEN the system SHALL interpolate smoothly using lerp with smoothing factor 0.2 to balance responsiveness and smoothness

2.1.4 WHEN the detection interval is 1000ms THEN the visual animation SHALL run at 60fps using requestAnimationFrame to interpolate between detection updates

2.1.5 WHEN a tracked object disappears from detection for 2+ consecutive frames THEN the system SHALL fade out the box smoothly over 500ms before removing it

2.1.6 WHEN new detection data arrives THEN the system SHALL update target positions immediately while current positions continue interpolating smoothly

---

### 2.2 Automatic Worker Session Expiry

**Property: FOR ALL X WHERE worker session is inactive, system SHALL automatically expire and clean up**

2.2.1 WHEN a worker session has no PPE detection updates for a configurable timeout period (default: 30 minutes) THEN the system SHALL automatically mark the session as expired by setting `checked_out_at` timestamp

2.2.2 WHEN a worker session is marked as expired or checkout is completed THEN the system SHALL set `checked_out_at` timestamp instead of hard-deleting the record, preserving historical data

2.2.3 WHEN the admin monitoring dashboard loads active workers THEN the system SHALL query only sessions where `checked_out_at IS NULL`, filtering out expired sessions

2.2.4 WHEN a background cleanup task runs (every 10 minutes) THEN the system SHALL identify and expire stale sessions that exceed the inactivity timeout threshold

2.2.5 WHEN session history is queried for analytics or compliance THEN the system SHALL provide accurate check-in/check-out times and session duration calculated from timestamps

---

### 2.3 Automatic PPE Violation Alerts

**Property: FOR ALL X WHERE PPE violation is detected, system SHALL create alert records**

2.3.1 WHEN the `/camera/detect-frame` endpoint identifies a PPE violation (compliance_status = "violation") THEN the system SHALL insert a record into both `ppe_events` AND `worker_alerts` tables

2.3.2 WHEN a PPE violation alert is created in `worker_alerts` THEN the alert SHALL include worker_id, zone_id, alert_type ("danger"), message describing the specific PPE violation, and timestamp

2.3.3 WHEN Supabase Realtime is configured THEN the `worker_alerts` table SHALL have replication enabled to support real-time notifications to workers

2.3.4 WHEN the same PPE violation persists across multiple detection frames THEN the system SHALL implement rate limiting (max 1 alert per worker per violation type per 5 minutes) to avoid alert flooding

2.3.5 WHEN a worker has an active session THEN they SHALL receive real-time notifications for alerts within 1 second of alert creation via Supabase Realtime subscription

---

### 2.4 Robust HazMon Card Layout

**Property: FOR ALL X WHERE card is displayed, layout SHALL remain contained and readable**

2.4.1 WHEN HazmonCardReveal modal uses 3D perspective transforms THEN the parent container SHALL include `overflow-hidden` to prevent visual leakage outside bounds

2.4.2 WHEN FooterStat displays long text content THEN the component SHALL use `line-clamp` with appropriate max-width constraints OR alternative layout (tooltip on hover) for small screens

2.4.3 WHEN canvas elements are used for camera overlays THEN the sizing logic SHALL correctly account for DPR (device pixel ratio), container dimensions, and video aspect ratio using object-cover calculations

2.4.4 WHEN bounding boxes are drawn on canvas overlays THEN the coordinate transformation SHALL accurately map from native video resolution to displayed canvas coordinates, accounting for object-cover scaling and centering

---

## Expected Behavior

### Preservation Requirements

**Property: FOR ALL X WHERE ¬isBugCondition(X), system SHALL CONTINUE TO function as before**

3.1.1 WHEN detection data for static or slowly-moving objects arrives THEN the system SHALL CONTINUE TO display accurate bounding boxes without introducing new jitter

3.1.2 WHEN a worker manually clicks the "Check Out" button THEN the system SHALL CONTINUE TO remove them from active monitoring dashboard immediately

3.1.3 WHEN admin sends a manual alert through AdminLiveMonitoring interface THEN the system SHALL CONTINUE TO insert into `worker_alerts` and trigger real-time notifications correctly

3.1.4 WHEN PPE detection correctly identifies compliant workers THEN the system SHALL CONTINUE TO create only `ppe_events` records without creating unnecessary alerts

3.1.5 WHEN HazMon cards are displayed on desktop screens with adequate space THEN the layout SHALL CONTINUE TO render correctly without modification

3.1.6 WHEN real-time Supabase subscriptions for `worker_zone_map` and `ppe_events` receive updates THEN the admin dashboard SHALL CONTINUE TO refresh automatically

3.1.7 WHEN camera streams (both device and MJPEG proxy) are functioning correctly THEN the video feed quality and frame rate SHALL CONTINUE TO match current performance

3.1.8 WHEN interpolation smoothing factor is applied to bounding boxes THEN object detection accuracy metrics SHALL CONTINUE TO remain unchanged as interpolation is visual-only

3.1.9 WHEN the detection inference interval is 1000ms THEN the system SHALL CONTINUE TO use this interval for backend processing, with only the visual rendering loop running at higher frequency

3.1.10 WHEN worker session data is queried for historical analytics or compliance reporting THEN the system SHALL CONTINUE TO provide accurate check-in/check-out times and session metadata

---

## Hypothesized Root Cause

### Bug 1: Jittery Bounding Box Animation

Based on code analysis of `DeviceCameraStream.tsx`, the most likely issues are:

1. **Fine-Grained Tracking Key**: The function `updateSmoothedBoxTargets()` generates keys using `${det.class}-${Math.round(det.box[0]/50)}-${Math.round(det.box[1]/50)}`. With 50px grid, a person moving from x=400 to x=430 changes grid cell (8→9), creating a new key and losing tracking continuity.

2. **Stale Closure Capture**: The `startSmoothAnimation()` function is called from `startFrameCapture()` and creates an `animate()` closure. This closure captures the `detection` state value at definition time. When new detection data arrives via `setDetection(data)`, the animation loop continues referencing the old captured value instead of the current live state.

3. **No Fade-Out Mechanism**: When objects disappear from detection (detection array no longer contains them), the code immediately removes them from `smoothedBoxesRef.current` via `newBoxes` replacement. There's no graceful fade-out or opacity transition.

4. **Box Position Snap**: When a new key is created for a "new" detection (actually same object, new grid cell), the code initializes with `current: det.box, target: det.box`, causing immediate snap to new position instead of smooth transition from old position.

---

### Bug 2: Worker Session Persistence

Based on code analysis of `AdminLiveMonitoring.tsx` and database schema:

1. **No Expiry Check Logic**: The `loadMonitoringData()` function queries `worker_zone_map` with `.not("worker_id", "is", null)` but has no filter for session age or last activity time. There's no background task checking for stale sessions.

2. **Hard DELETE on Checkout**: (Inferred from requirements) The current `checkOut()` function performs a hard DELETE operation on `worker_zone_map`, completely removing the record instead of setting a `checked_out_at` timestamp.

3. **Missing `checked_out_at` Column**: The `worker_zone_map` table currently only has `checked_in_at` timestamp. There's no `checked_out_at` field to track when sessions end or calculate session duration.

4. **No Activity Tracking**: The system doesn't track `last_ppe_detection_at` or similar field to detect when a worker's session becomes inactive (no camera detections for extended period).

---

### Bug 3: Missing PPE Violation Alerts

Based on code analysis of `backend/routers/camera_monitor.py`:

1. **Alert Insertion Missing**: The `/camera/detect-frame` endpoint (lines 202-256) only inserts into `ppe_events` table (lines 240-251) but never inserts into `worker_alerts` table. Manual alerts from admin dashboard work because `AdminLiveMonitoring.tsx` directly inserts into `worker_alerts` (line 223).

2. **No Rate Limiting Logic**: The endpoint processes every frame and logs compliance events on status change (lines 133-149), but there's no rate limiting to prevent creating multiple alerts for the same persisting violation. Without rate limiting, a 5-minute violation would create 300 alerts (one per second).

3. **Realtime Replication Uncertainty**: The code shows `worker_zone_map` and `ppe_events` subscriptions working (AdminLiveMonitoring.tsx lines 60-78), but there's no explicit confirmation that `worker_alerts` table has Supabase Realtime replication enabled in database configuration.

4. **Alert Payload Structure**: The system needs to define what alert message to send. Current manual alerts use custom admin-written messages, but automated alerts need formatted messages like "⚠️ Missing Helmet - Please equip safety helmet immediately".

---

### Bug 4: HazMon Card Layout Issues

Based on code analysis of `HazmonCardReveal.tsx` and camera components:

1. **3D Transform Without Overflow**: The `HazmonCardReveal` component uses framer-motion with 3D transforms (lines 74-82: `scale`, `rotate`, `perspective`) but the parent container (line 73: `motion.div`) doesn't have `overflow-hidden` class. On some browsers/devices, the 3D perspective can cause card edges to leak outside the modal boundary.

2. **Text Truncation**: The FooterStat section (lines 248-275) uses `line-clamp-2` for weakness/resistance text. For long text like "Certified explosive-rated storage, remote handling protocol" (67 chars), this truncates mid-word and the ellipsis is barely visible on screens <375px width.

3. **Canvas DPR Calculation**: In `DeviceCameraStream.tsx` (lines 250-255), the canvas sizing uses `const dpr = Math.min(window.devicePixelRatio || 1, 2)` and `canvas.width = Math.round(container.width * dpr)`. However, the subsequent `ctx.setTransform(dpr, 0, 0, dpr, 0, 0)` may not correctly account for the actual displayed size vs. backing store size on all devices.

4. **Coordinate Transform**: The bounding box drawing logic (lines 260-270) calculates `scale`, `drawnWidth`, `drawnHeight`, `offsetX`, `offsetY` to map from native video resolution to displayed canvas. However, if the canvas size doesn't match the container size (due to DPR or rounding), the coordinate mapping will be slightly off, causing boxes to not align perfectly with objects in the video.

---

## Correctness Properties

Property 1: Bug Condition - Smooth Bounding Box Tracking

_For any_ detection frame where position changes by any amount, the fixed `DeviceCameraStream` component SHALL maintain stable tracking keys using 100px grid tolerance, reference current live detection state via useRef, and interpolate box positions smoothly at 60fps using requestAnimationFrame with lerp factor 0.2, ensuring visual smoothness without jitter.

**Validates: Requirements 2.1.1, 2.1.2, 2.1.3, 2.1.4**

---

Property 2: Preservation - Smooth Animation Without New Jitter

_For any_ detection frame where objects are static or moving slowly (<25px/frame), the fixed bounding box system SHALL produce exactly the same visual result as the original system, preserving smooth rendering for already-working cases without introducing new jitter or lag.

**Validates: Requirements 3.1.1, 3.1.8, 3.1.9**

---

Property 3: Bug Condition - Automatic Session Expiry

_For any_ worker session where the last PPE detection was more than 30 minutes ago (configurable), the fixed session management system SHALL automatically set `checked_out_at` timestamp within the next background cleanup cycle (max 10 minutes), removing the session from active worker dashboard display while preserving historical data.

**Validates: Requirements 2.2.1, 2.2.2, 2.2.3, 2.2.4**

---

Property 4: Preservation - Manual Checkout Behavior

_For any_ worker who manually clicks the "Check Out" button, the fixed session management system SHALL immediately set `checked_out_at` timestamp and remove them from the active monitoring dashboard within 1 second, matching the current behavior exactly.

**Validates: Requirements 3.1.2, 3.1.10**

---

Property 5: Bug Condition - Automatic PPE Violation Alerts

_For any_ PPE detection frame where compliance_status = "violation", the fixed `/camera/detect-frame` endpoint SHALL insert records into both `ppe_events` AND `worker_alerts` tables with properly formatted alert messages, subject to rate limiting of maximum 1 alert per worker per violation type per 5 minutes, enabling real-time notifications to workers.

**Validates: Requirements 2.3.1, 2.3.2, 2.3.3, 2.3.4, 2.3.5**

---

Property 6: Preservation - Manual Admin Alerts

_For any_ alert that an admin sends manually through the AdminLiveMonitoring interface, the fixed alert system SHALL continue to insert into `worker_alerts` with the admin-specified message and alert type, triggering real-time notifications exactly as it currently does.

**Validates: Requirements 3.1.3**

---

Property 7: Preservation - Compliant Worker Logging

_For any_ PPE detection frame where compliance_status = "compliant", the fixed system SHALL continue to insert ONLY into `ppe_events` table without creating any alerts in `worker_alerts`, avoiding unnecessary alert noise for workers following proper safety procedures.

**Validates: Requirements 3.1.4**

---

Property 8: Bug Condition - Contained HazMon Card Layout

_For any_ device viewport width <375px OR when 3D perspective transforms are applied, the fixed HazmonCardReveal component SHALL constrain all visual elements within the modal container boundaries using overflow-hidden, truncate long text gracefully with visible ellipsis, and accurately map bounding box coordinates from native video resolution to displayed canvas space accounting for object-cover transformations.

**Validates: Requirements 2.4.1, 2.4.2, 2.4.3, 2.4.4**

---

Property 9: Preservation - Desktop HazMon Display

_For any_ device viewport width ≥768px with adequate screen space, the fixed HazmonCardReveal component SHALL render exactly as it currently does, preserving the existing visual design, 3D animations, and text display without any degradation.

**Validates: Requirements 3.1.5**

---

## Fix Implementation

### Changes Required

#### Bug 1: Smooth Bounding Box Animation

**File**: `frontend/src/components/DeviceCameraStream.tsx`

**Function**: `updateSmoothedBoxTargets()`, `startSmoothAnimation()`, `startFrameCapture()`

**Specific Changes**:

1. **Increase Tracking Grid Tolerance** (Line ~198):
   ```typescript
   // BEFORE:
   const key = `${det.class}-${Math.round(det.box[0]/50)}-${Math.round(det.box[1]/50)}`;
   
   // AFTER:
   const key = `${det.class}-${Math.round(det.box[0]/100)}-${Math.round(det.box[1]/100)}`;
   ```
   Rationale: 100px grid allows ±50px movement before key change, preventing tracking loss for normal person movement.

2. **Fix Stale Closure with useRef** (Line ~66, ~165):
   ```typescript
   // BEFORE:
   const [detection, setDetection] = useState<PPEDetection | null>(null);
   
   // AFTER:
   const [detection, setDetection] = useState<PPEDetection | null>(null);
   const detectionRef = useRef<PPEDetection | null>(null);
   
   // In setDetection callbacks:
   setDetection(data);
   detectionRef.current = data;  // Keep ref synced
   ```
   
   ```typescript
   // In startSmoothAnimation() - Line ~223:
   // BEFORE:
   if (!detection || !videoRef.current || !canvasRef.current) {
   
   // AFTER:
   if (!detectionRef.current || !videoRef.current || !canvasRef.current) {
   ```
   Rationale: useRef provides stable reference that animation loop can read current value from.

3. **Add Smooth Fade-Out for Disappeared Objects** (New logic in `updateSmoothedBoxTargets`):
   ```typescript
   function updateSmoothedBoxTargets(detectionData: PPEDetection) {
     const newBoxes = new Map<string, SmoothedBox>();
     const currentTime = Date.now();
     
     // Mark all current boxes as "not seen this frame"
     smoothedBoxesRef.current.forEach((box, key) => {
       box.lastSeenTime = box.lastSeenTime || currentTime;
     });
   
     detectionData.detections.forEach((det, idx) => {
       const key = `${det.class}-${Math.round(det.box[0]/100)}-${Math.round(det.box[1]/100)}`;
       
       const existing = smoothedBoxesRef.current.get(key);
       
       if (existing) {
         newBoxes.set(key, {
           current: existing.current,
           target: det.box,
           class: det.class,
           confidence: det.confidence,
           opacity: 1.0,
           lastSeenTime: currentTime  // Update: still visible
         });
       } else {
         newBoxes.set(key, {
           current: det.box,
           target: det.box,
           class: det.class,
           confidence: det.confidence,
           opacity: 1.0,
           lastSeenTime: currentTime
         });
       }
     });
     
     // Keep boxes that disappeared recently, fade them out
     smoothedBoxesRef.current.forEach((box, key) => {
       if (!newBoxes.has(key)) {
         const timeSinceLastSeen = currentTime - (box.lastSeenTime || currentTime);
         if (timeSinceLastSeen < 2000) {  // Keep for 2 seconds
           newBoxes.set(key, {
             ...box,
             opacity: Math.max(0, 1 - timeSinceLastSeen / 500)  // Fade over 500ms
           });
         }
       }
     });
     
     smoothedBoxesRef.current = newBoxes;
   }
   ```
   Rationale: Smooth fade-out over 500ms prevents abrupt box disappearance when detection temporarily fails.

4. **Increase Smoothing Factor** (Line ~235):
   ```typescript
   // BEFORE:
   const smoothingFactor = 0.2;
   
   // AFTER:
   const smoothingFactor = 0.2;  // Already optimal (0.2 = smooth but responsive)
   ```
   No change needed - 0.2 is already a good balance.

5. **Render Opacity in drawSmoothedOverlay** (Line ~270-330):
   ```typescript
   // Add opacity to drawing context:
   ctx.globalAlpha = smoothedBox.opacity || 1.0;
   
   // ... existing drawing code ...
   
   ctx.globalAlpha = 1.0;  // Reset
   ```
   Rationale: Render boxes at reduced opacity during fade-out transition.

---

#### Bug 2: Worker Session Auto-Expiry

**Database Schema Change**:

```sql
-- Add checked_out_at column to worker_zone_map
ALTER TABLE worker_zone_map 
ADD COLUMN IF NOT EXISTS checked_out_at timestamptz DEFAULT NULL,
ADD COLUMN IF NOT EXISTS last_activity_at timestamptz DEFAULT NOW();

-- Add computed column for session duration (in minutes)
ALTER TABLE worker_zone_map 
ADD COLUMN IF NOT EXISTS session_duration_minutes integer 
GENERATED ALWAYS AS (
  CASE 
    WHEN checked_out_at IS NOT NULL 
    THEN EXTRACT(EPOCH FROM (checked_out_at - checked_in_at)) / 60
    ELSE NULL
  END
) STORED;

-- Create index for efficient active session queries
CREATE INDEX IF NOT EXISTS idx_worker_zone_map_active 
ON worker_zone_map(checked_out_at, last_activity_at) 
WHERE checked_out_at IS NULL;

-- Create index for session history queries
CREATE INDEX IF NOT EXISTS idx_worker_zone_map_history
ON worker_zone_map(checked_in_at DESC);
```

**File**: `backend/routers/camera_monitor.py`

**Function**: `detect_frame()`, new `cleanup_stale_sessions()`

**Specific Changes**:

1. **Update Last Activity Timestamp** (Line ~240-251):
   ```python
   # AFTER logging ppe_events, also update last_activity_at:
   if supabase and zone_id:
       status = "compliant" if result['compliant'] else "violation"
       
       try:
           workers_result = supabase.table("worker_zone_map").select("worker_id").eq("zone_id", zone_id).execute()
           if workers_result.data:
               for worker_row in workers_result.data:
                   worker_id = worker_row['worker_id']
                   
                   # Insert PPE event
                   supabase.table("ppe_events").insert({
                       "worker_id": worker_id,
                       "zone_id": zone_id,
                       "detected_ppe": result['detections'],
                       "compliance_status": status,
                       "camera_station_id": station_id
                   }).execute()
                   
                   # NEW: Update last_activity_at
                   supabase.table("worker_zone_map").update({
                       "last_activity_at": datetime.now().isoformat()
                   }).eq("worker_id", worker_id).eq("zone_id", zone_id).execute()
                   
       except Exception as e:
           logger.error(f"Failed to log PPE event: {e}")
   ```

2. **Add Background Cleanup Task** (New function):
   ```python
   async def cleanup_stale_sessions():
       """
       Background task that runs every 10 minutes to expire stale worker sessions.
       A session is stale if last_activity_at is older than TIMEOUT threshold (default 30 minutes).
       """
       TIMEOUT_MINUTES = int(os.getenv("SESSION_TIMEOUT_MINUTES", "30"))
       CLEANUP_INTERVAL_S = int(os.getenv("SESSION_CLEANUP_INTERVAL_S", "600"))  # 10 minutes
       
       logger.info(f"Starting session cleanup task (timeout: {TIMEOUT_MINUTES}min, interval: {CLEANUP_INTERVAL_S}s)")
       
       while True:
           try:
               await asyncio.sleep(CLEANUP_INTERVAL_S)
               
               if not supabase:
                   continue
               
               # Calculate timeout threshold
               timeout_threshold = datetime.now() - timedelta(minutes=TIMEOUT_MINUTES)
               
               # Find stale sessions
               result = supabase.table("worker_zone_map").select("worker_id, zone_id, last_activity_at").is_("checked_out_at", "null").execute()
               
               if not result.data:
                   continue
               
               expired_count = 0
               for session in result.data:
                   last_activity = datetime.fromisoformat(session['last_activity_at'].replace('Z', '+00:00'))
                   
                   if last_activity < timeout_threshold:
                       # Expire session by setting checked_out_at
                       supabase.table("worker_zone_map").update({
                           "checked_out_at": datetime.now().isoformat()
                       }).eq("worker_id", session['worker_id']).eq("zone_id", session['zone_id']).execute()
                       
                       expired_count += 1
                       logger.info(f"Expired stale session: worker={session['worker_id'][:8]}, last_activity={last_activity}")
               
               if expired_count > 0:
                   logger.info(f"Expired {expired_count} stale sessions")
                   
           except asyncio.CancelledError:
               logger.info("Session cleanup task cancelled")
               break
           except Exception as e:
               logger.error(f"Error in session cleanup task: {e}")
   ```

3. **Start Cleanup Task on App Startup** (In `main.py`):
   ```python
   @app.on_event("startup")
   async def startup_event():
       """Log startup information and start background tasks"""
       print("=" * 60)
       print("🚀 ChemSafe Backend Starting...")
       # ... existing startup logs ...
       
       # Start session cleanup task
       from routers.camera_monitor import cleanup_stale_sessions
       asyncio.create_task(cleanup_stale_sessions())
       print("✅ Session cleanup task started")
   ```

4. **Update Query in AdminLiveMonitoring** (Line ~103-114):
   ```typescript
   // BEFORE:
   const { data: workers, error: workersError } = await supabase
     .from("worker_zone_map")
     .select(`...`)
     .in("zone_id", zoneIds)
     .not("worker_id", "is", null)
     .not("checked_in_at", "is", null");
   
   // AFTER:
   const { data: workers, error: workersError } = await supabase
     .from("worker_zone_map")
     .select(`...`)
     .in("zone_id", zoneIds)
     .is("checked_out_at", null)  // Only active sessions
     .not("worker_id", "is", null")
     .not("checked_in_at", "is", null");
   ```

5. **Change Checkout from DELETE to UPDATE** (Worker dashboard - new implementation):
   ```typescript
   async function handleCheckout() {
     const supabase = createClient();
     
     // BEFORE: Hard DELETE
     // await supabase.from("worker_zone_map").delete().eq("worker_id", workerId);
     
     // AFTER: Soft checkout with timestamp
     const { error } = await supabase
       .from("worker_zone_map")
       .update({ checked_out_at: new Date().toISOString() })
       .eq("worker_id", workerId)
       .eq("zone_id", zoneId);
     
     if (error) {
       console.error("Checkout failed:", error);
       alert("Failed to check out");
     } else {
       // Redirect to home or success page
       router.push("/worker/checkout-success");
     }
   }
   ```

---

#### Bug 3: Automatic PPE Violation Alerts

**File**: `backend/routers/camera_monitor.py`

**Function**: `detect_frame()`, new `should_send_alert()`

**Specific Changes**:

1. **Add Alert Rate Limiting Cache** (Module-level):
   ```python
   # Alert rate limiting: track last alert time per (worker_id, violation_type)
   _last_alert_times: Dict[str, datetime] = {}
   ALERT_RATE_LIMIT_MINUTES = int(os.getenv("ALERT_RATE_LIMIT_MINUTES", "5"))
   
   def should_send_alert(worker_id: str, violation_type: str) -> bool:
       """
       Check if enough time has passed since last alert for this violation.
       Rate limit: max 1 alert per worker per violation type per 5 minutes.
       """
       key = f"{worker_id}:{violation_type}"
       now = datetime.now()
       
       last_alert = _last_alert_times.get(key)
       if last_alert:
           time_since_last = (now - last_alert).total_seconds() / 60
           if time_since_last < ALERT_RATE_LIMIT_MINUTES:
               return False  # Too soon, skip alert
       
       # Update last alert time
       _last_alert_times[key] = now
       return True
   ```

2. **Insert into worker_alerts on Violation** (Line ~240-251, expanded):
   ```python
   if supabase and zone_id:
       status = "compliant" if result['compliant'] else "violation"
       
       try:
           workers_result = supabase.table("worker_zone_map").select("worker_id").eq("zone_id", zone_id).execute()
           if workers_result.data:
               for worker_row in workers_result.data:
                   worker_id = worker_row['worker_id']
                   
                   # Insert PPE event (existing)
                   supabase.table("ppe_events").insert({
                       "worker_id": worker_id,
                       "zone_id": zone_id,
                       "detected_ppe": result['detections'],
                       "compliance_status": status,
                       "camera_station_id": station_id
                   }).execute()
                   
                   # Update last activity (from Bug 2 fix)
                   supabase.table("worker_zone_map").update({
                       "last_activity_at": datetime.now().isoformat()
                   }).eq("worker_id", worker_id).eq("zone_id", zone_id).execute()
                   
                   # NEW: Create alert on violation (with rate limiting)
                   if status == "violation" and result['violations']:
                       for violation in result['violations']:
                           # Check rate limit
                           if should_send_alert(worker_id, violation):
                               # Format alert message
                               violation_name = violation.replace("missing_", "").replace("_", " ").title()
                               alert_message = f"⚠️ PPE Violation Detected: Missing {violation_name}. Please equip immediately for your safety."
                               
                               # Insert alert
                               try:
                                   supabase.table("worker_alerts").insert({
                                       "worker_id": worker_id,
                                       "zone_id": zone_id,
                                       "alert_type": "danger",
                                       "message": alert_message,
                                       "sent_by": None,  # NULL for automated alerts
                                       "metadata": {
                                           "source": "automated_camera_detection",
                                           "violation_type": violation,
                                           "station_id": station_id,
                                           "confidence": result['detections'][0]['confidence'] if result['detections'] else None
                                       }
                                   }).execute()
                                   
                                   logger.info(f"Created alert for worker {worker_id[:8]}: {violation}")
                               except Exception as alert_error:
                                   logger.error(f"Failed to create alert: {alert_error}")
                           else:
                               logger.debug(f"Skipped alert for {worker_id[:8]}:{violation} (rate limited)")
                   
       except Exception as e:
           logger.error(f"Failed to process PPE detection: {e}")
   ```

3. **Enable Supabase Realtime on worker_alerts** (Database migration):
   ```sql
   -- Enable realtime for worker_alerts table
   ALTER PUBLICATION supabase_realtime ADD TABLE worker_alerts;
   
   -- Verify replication is enabled
   SELECT * FROM pg_publication_tables WHERE pubname = 'supabase_realtime';
   ```

4. **Update Worker Dashboard Subscription** (Frontend - verify exists):
   ```typescript
   // In worker dashboard component:
   useEffect(() => {
     const supabase = createClient();
     
     // Subscribe to worker_alerts for this worker
     const alertChannel = supabase
       .channel('worker-alerts')
       .on('postgres_changes',
         {
           event: 'INSERT',
           schema: 'public',
           table: 'worker_alerts',
           filter: `worker_id=eq.${workerId}`
         },
         (payload) => {
           console.log('New alert received:', payload.new);
           // Show notification to worker
           showAlertNotification(payload.new);
         }
       )
       .subscribe();
     
     return () => {
       supabase.removeChannel(alertChannel);
     };
   }, [workerId]);
   ```

---

#### Bug 4: HazMon Card Layout Fixes

**File**: `frontend/src/components/HazmonCardReveal.tsx`

**Specific Changes**:

1. **Add overflow-hidden to Modal Container** (Line ~73):
   ```typescript
   // BEFORE:
   <motion.div
     initial={{ scale: 0.94, opacity: 0, y: 16 }}
     animate={{ scale: 1, opacity: 1, y: 0 }}
     exit={{ scale: 0.96, opacity: 0 }}
     transition={{ type: 'spring', damping: 25, stiffness: 300 }}
     className="relative w-[92vw] max-w-[380px] max-h-[90vh] mx-auto flex flex-col"
     onClick={(e) => e.stopPropagation()}
   >
   
   // AFTER:
   <motion.div
     initial={{ scale: 0.94, opacity: 0, y: 16 }}
     animate={{ scale: 1, opacity: 1, y: 0 }}
     exit={{ scale: 0.96, opacity: 0 }}
     transition={{ type: 'spring', damping: 25, stiffness: 300 }}
     className="relative w-[92vw] max-w-[380px] max-h-[90vh] mx-auto flex flex-col overflow-hidden"
     onClick={(e) => e.stopPropagation()}
     style={{ perspective: '1000px' }}  // Move perspective here
   >
   ```

2. **Add overflow-hidden to Card Container** (Line ~87):
   ```typescript
   // BEFORE:
   <div className="relative rounded-sm bg-[#F7F4EC] text-[#1C1A16] overflow-hidden border-[3px] border-dashed border-[#1C1A16]/60 flex flex-col h-full min-h-0 shadow-xl">
   
   // AFTER: (already has overflow-hidden - verify it applies to 3D transforms)
   <div className="relative rounded-sm bg-[#F7F4EC] text-[#1C1A16] overflow-hidden border-[3px] border-dashed border-[#1C1A16]/60 flex flex-col h-full min-h-0 shadow-xl">
   ```
   No change needed - already correct.

3. **Improve Text Truncation** (Lines 248-275 - FooterStat section):
   ```typescript
   // BEFORE (conceptual - actual code structure varies):
   <div className="px-1 py-2">
     <p className="text-[#5B5548] text-[9px] font-bold uppercase tracking-wider mb-1">
       Reacts with
     </p>
     {weakness && WeaknessIcon ? (
       <div className="flex flex-col items-center gap-1">
         <WeaknessIcon className="w-3.5 h-3.5" style={{ color: weakness.primaryColor }} />
         <span className="text-[10px] font-medium truncate w-full px-1">
           {weakness.name}
         </span>
       </div>
     ) : (
       <span className="text-[#5B5548] text-[9px]">None known</span>
     )}
   </div>
   
   // AFTER (add max-width and better truncation):
   <div className="px-1 py-2 min-w-0">  {/* Add min-w-0 for flex truncation */}
     <p className="text-[#5B5548] text-[9px] font-bold uppercase tracking-wider mb-1">
       Reacts with
     </p>
     {weakness && WeaknessIcon ? (
       <div className="flex flex-col items-center gap-1 min-w-0">  {/* Add min-w-0 */}
         <WeaknessIcon className="w-3.5 h-3.5" style={{ color: weakness.primaryColor }} />
         <span 
           className="text-[10px] font-medium truncate w-full px-1 max-w-[80px]"  {/* Add max-width */}
           title={weakness.name}  {/* Add tooltip */}
         >
           {weakness.name}
         </span>
       </div>
     ) : (
       <span className="text-[#5B5548] text-[9px]">None known</span>
     )}
   </div>
   ```
   Rationale: `min-w-0` enables proper flex truncation, `max-w-[80px]` prevents overflow, `title` provides full text on hover.

**File**: `frontend/src/components/DeviceCameraStream.tsx`

**Function**: `drawSmoothedOverlay()`

**Specific Changes**:

4. **Fix Canvas DPR Calculation** (Lines 250-255):
   ```typescript
   // BEFORE:
   const dpr = Math.min(window.devicePixelRatio || 1, 2);
   canvas.width = Math.round(container.width * dpr);
   canvas.height = Math.round(container.height * dpr);
   
   ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
   ctx.clearRect(0, 0, container.width, container.height);
   
   // AFTER:
   const dpr = Math.min(window.devicePixelRatio || 1, 2);
   const canvasWidth = Math.round(container.width * dpr);
   const canvasHeight = Math.round(container.height * dpr);
   
   // Only update canvas size if changed (avoids unnecessary re-allocation)
   if (canvas.width !== canvasWidth || canvas.height !== canvasHeight) {
     canvas.width = canvasWidth;
     canvas.height = canvasHeight;
   }
   
   ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
   ctx.clearRect(0, 0, container.width, container.height);  // Use logical size for clear
   ```
   Rationale: Avoid unnecessary canvas re-allocation, use correct logical dimensions.

5. **Verify Coordinate Transform Accuracy** (Lines 260-270):
   ```typescript
   // Current code (verify correctness):
   const scale = Math.max(
     container.width / video.videoWidth,
     container.height / video.videoHeight
   );
   const drawnWidth = video.videoWidth * scale;
   const drawnHeight = video.videoHeight * scale;
   const offsetX = (container.width - drawnWidth) / 2;
   const offsetY = (container.height - drawnHeight) / 2;
   ```
   This logic is correct for object-cover transformation. No change needed.

**File**: `frontend/src/components/CameraPPEOverlay.tsx`

**Specific Changes**:

6. **Same Canvas DPR Fix** (Lines 62-70):
   ```typescript
   // Apply same DPR optimization as DeviceCameraStream:
   const dpr = Math.min(window.devicePixelRatio || 1, 2);
   const canvasWidth = Math.round(container.width * dpr);
   const canvasHeight = Math.round(container.height * dpr);
   
   if (canvas.width !== canvasWidth || canvas.height !== canvasHeight) {
     canvas.width = canvasWidth;
     canvas.height = canvasHeight;
   }
   ```

---

## Testing Strategy

### Validation Approach

The testing strategy follows a three-phase approach:
1. **Exploratory Testing** - Surface counterexamples on unfixed code to confirm root causes
2. **Fix Verification** - Verify fixes work correctly for buggy inputs
3. **Preservation Testing** - Ensure unchanged behaviors remain intact

---

### Bug 1: Bounding Box Animation

#### Exploratory Bug Condition Checking

**Goal**: Confirm that current code produces jittery animation BEFORE implementing the fix.

**Test Plan**: 
- Deploy current unfixed code to staging
- Set up device camera with person moving normally (walking pace)
- Record screen video at 60fps
- Analyze frame-by-frame for box position snaps

**Test Cases**:
1. **Normal Movement Test**: Person walks across frame → observe tracking key changes → confirm boxes snap (will fail on unfixed code)
2. **Stale Closure Test**: Check browser console logs → verify animation loop references old detection data (will fail on unfixed code)
3. **Disappearance Test**: Person briefly turns away → observe abrupt box disappearance (will fail on unfixed code)

**Expected Counterexamples**:
- Box position changes >25px/frame cause immediate snap instead of smooth interpolation
- Console shows "Using detection from 2s ago" when new data arrived
- Boxes vanish instantly when detection temporarily fails

#### Fix Checking

**Goal**: Verify smooth animation for all movement scenarios.

**Test Cases**:
1. **Smooth Movement**: Person walks across frame → boxes should interpolate smoothly at 60fps → no snaps or jitter
2. **Fast Movement**: Person runs or jumps → boxes should lag slightly but interpolate smoothly → no tracking loss
3. **Fade-Out**: Person leaves frame → boxes should fade out over 500ms → no abrupt disappearance
4. **Re-Appearance**: Person returns after brief absence → boxes should resume smoothly → tracking maintained

**Acceptance Criteria**:
- Visual inspection shows smooth box movement matching video smoothness
- Frame analysis shows 60fps box updates between 1fps detection updates
- No console errors or tracking key resets during normal movement

#### Preservation Checking

**Goal**: Verify static/slow-moving objects continue to render smoothly.

**Test Cases**:
1. **Static Person**: Person stands still → boxes should remain stable → no movement or jitter
2. **Small Movements**: Person shifts weight slightly (<25px) → boxes should update smoothly → same as before fix
3. **Detection Accuracy**: Box positions should accurately match object positions → no offset introduced by interpolation

---

### Bug 2: Worker Session Auto-Expiry

#### Exploratory Bug Condition Checking

**Goal**: Confirm stale sessions persist indefinitely BEFORE fix.

**Test Plan**:
- Check into zone as worker
- Close browser tab without checkout
- Wait 35 minutes
- Check admin dashboard

**Test Cases**:
1. **Browser Close Test**: Worker closes browser → session stays in DB → admin sees "active" (will fail on unfixed code)
2. **Network Disconnect**: Disable Wi-Fi on worker device → session persists → admin sees "active" (will fail on unfixed code)
3. **Manual Checkout Test**: Worker clicks "Check Out" → session DELETE → no history (will fail - data loss on unfixed code)

**Expected Counterexamples**:
- Stale sessions remain in `worker_zone_map` indefinitely
- Admin dashboard shows workers as "active" hours after they left
- No session history available for compliance reporting

#### Fix Checking

**Goal**: Verify automatic expiry and session history preservation.

**Test Cases**:
1. **Auto-Expiry Test**: Check in → close browser → wait 35 minutes → background task expires session within 10 minutes
2. **Session History**: Expired session should have `checked_out_at` timestamp → duration calculated correctly
3. **Active Dashboard Filter**: Admin dashboard should only show workers with `checked_out_at IS NULL`
4. **Manual Checkout**: Worker clicks "Check Out" → `checked_out_at` set immediately → removed from dashboard

**Acceptance Criteria**:
- Stale sessions (>30min inactive) are expired within 10 minutes by background task
- All sessions have `checked_out_at` timestamp (either manual or automatic)
- Session history queryable for analytics/compliance
- Admin dashboard only shows truly active workers

#### Preservation Checking

**Goal**: Verify manual checkout continues to work immediately.

**Test Cases**:
1. **Immediate Checkout**: Worker clicks "Check Out" → should be removed from dashboard within 1 second → same behavior as before
2. **Checkout from Multiple Zones**: Worker checks out from one zone → other zone sessions unaffected
3. **Re-Check-In**: Worker checks out → checks back in → new session created correctly

---

### Bug 3: Automatic PPE Violation Alerts

#### Exploratory Bug Condition Checking

**Goal**: Confirm camera detection violations don't create alerts BEFORE fix.

**Test Plan**:
- Set up camera monitoring for test zone
- Worker enters without helmet
- Camera detects violation
- Check `ppe_events` and `worker_alerts` tables

**Test Cases**:
1. **Violation Detection Test**: Camera detects missing helmet → `ppe_events` row created → `worker_alerts` empty (will fail on unfixed code)
2. **Worker Notification Test**: Violation detected → worker dashboard receives no notification (will fail on unfixed code)
3. **Manual Alert Test**: Admin sends manual alert → `worker_alerts` row created → worker receives notification (works correctly - baseline)

**Expected Counterexamples**:
- `ppe_events` table has violation records
- `worker_alerts` table has no corresponding automated alert records
- Workers receive no notifications despite violations being detected

#### Fix Checking

**Goal**: Verify automated alerts are created and workers receive notifications.

**Test Cases**:
1. **First Violation**: Camera detects missing helmet → both `ppe_events` AND `worker_alerts` created → worker receives notification within 1 second
2. **Alert Message Format**: Alert message should be "⚠️ PPE Violation Detected: Missing Helmet. Please equip immediately for your safety."
3. **Rate Limiting**: Same violation persists for 10 minutes → only 2 alerts created (one at 0min, one at 5min) → not 600 alerts
4. **Multiple Violations**: Missing helmet AND gloves → 2 separate alerts created (one per violation type)
5. **Realtime Notification**: Worker dashboard subscription receives alert → notification displayed → acknowledged by worker

**Acceptance Criteria**:
- Every violation creates records in both `ppe_events` AND `worker_alerts`
- Workers receive real-time notifications within 1 second
- Rate limiting prevents alert spam (max 1 per 5 minutes per violation type)
- Alert messages are properly formatted and actionable

#### Preservation Checking

**Goal**: Verify compliant workers and manual alerts continue to work.

**Test Cases**:
1. **Compliant Worker**: Camera detects all PPE present → only `ppe_events` created → no alert → worker receives no unnecessary notifications
2. **Manual Admin Alert**: Admin sends custom message → `worker_alerts` created with admin message → worker receives notification → works exactly as before
3. **Alert Type Preserved**: Manual alerts can be "info", "warning", or "danger" → automated alerts always "danger" → both work correctly

---

### Bug 4: HazMon Card Layout Fixes

#### Exploratory Bug Condition Checking

**Goal**: Confirm layout issues on small screens BEFORE fix.

**Test Plan**:
- Open HazMon card on various devices (iPhone SE, Pixel 5, iPad, desktop)
- Test viewport widths: 320px, 375px, 768px, 1920px
- Check for overflow, truncation, canvas alignment

**Test Cases**:
1. **3D Transform Overflow**: On mobile → open card with 3D flip → check if card edges leak outside modal (may fail on some browsers)
2. **Text Truncation**: Card with long weakness text → check if truncated mid-word or ellipsis invisible (may fail on <375px screens)
3. **Canvas Alignment**: Device camera with bounding boxes → check if boxes align perfectly with objects (may fail on high DPR displays)

**Expected Counterexamples**:
- Card edges visible outside modal boundary during 3D animation
- Long text truncated awkwardly: "Certified explosive-rated stora..."
- Bounding boxes slightly offset from detected objects on high DPR screens

#### Fix Checking

**Goal**: Verify contained layout and accurate rendering.

**Test Cases**:
1. **Overflow Containment**: 3D card animation → all content stays within modal bounds → no leakage
2. **Text Truncation**: Long weakness text → truncates at word boundary → ellipsis visible → hover shows full text
3. **Canvas Rendering**: Bounding boxes align perfectly with video objects → accurate on all DPR levels (1x, 2x, 3x)
4. **Small Screen Layout**: 320px viewport → all elements visible and readable → no horizontal scroll

**Acceptance Criteria**:
- HazMon cards fully contained within modal on all screen sizes
- Text truncates gracefully with visible ellipsis and hover tooltip
- Canvas bounding boxes pixel-perfect aligned with video objects
- Layout works correctly on viewports 320px to 1920px

#### Preservation Checking

**Goal**: Verify desktop experience unchanged.

**Test Cases**:
1. **Desktop Layout**: 1920px viewport → card renders exactly as before → no degradation
2. **3D Animation**: Desktop 3D flip animation → works identically → same visual quality
3. **Normal Text Length**: Short weakness names → no truncation → display unchanged

---

### Unit Tests

For each bug fix, implement automated tests:

**Bug 1 - Bounding Box**:
- Test tracking key generation with various box positions
- Test lerp function with edge cases (0, 1, 0.5)
- Test fade-out opacity calculation

**Bug 2 - Session Expiry**:
- Mock session cleanup task with various inactivity durations
- Test query filter for active sessions only
- Test session duration calculation

**Bug 3 - Alerts**:
- Test rate limiting logic with various time intervals
- Test alert message formatting for different violation types
- Test worker_id filtering in Supabase queries

**Bug 4 - Layout**:
- Test canvas DPR calculation for various device pixel ratios
- Test coordinate transform for various video/container size combinations
- Test text truncation at various content lengths

---

### Property-Based Tests

**Bug 1 - Bounding Box**:
- Generate random person movements (position deltas, speeds)
- Verify all movements result in smooth interpolation
- Verify no tracking key changes for movements <50px

**Bug 2 - Session Expiry**:
- Generate random session inactivity durations
- Verify all sessions >30min inactive get expired
- Verify all sessions ≤30min remain active

**Bug 3 - Alerts**:
- Generate random violation sequences over time
- Verify rate limiting produces max 1 alert per 5min per type
- Verify all violations eventually produce alerts

**Bug 4 - Layout**:
- Generate random viewport sizes (320px-2560px)
- Verify all sizes render without overflow or misalignment
- Generate random text content lengths
- Verify truncation always shows ellipsis

---

### Integration Tests

**Bug 1 - Full Camera Flow**:
- Start device camera → person enters frame → moves around → leaves frame
- Verify smooth animation throughout entire flow
- Verify no console errors or tracking resets

**Bug 2 - Full Session Lifecycle**:
- Worker checks in → camera detects PPE → worker leaves (browser close) → wait 35min → verify auto-expiry
- Admin dashboard refreshes → verify worker no longer shown
- Query session history → verify checkout timestamp and duration

**Bug 3 - Full Alert Flow**:
- Worker enters without helmet → camera detects → alert created → worker dashboard receives notification → worker acknowledges → puts on helmet → camera detects compliance → alert resolved
- Verify full notification lifecycle works end-to-end

**Bug 4 - Full Card Display**:
- Scan chemical → HazMon card appears → test 3D flip → test text display → test on multiple devices
- Verify complete card interaction flow works correctly

---

## Performance Optimization Strategies

### Strategy 1: Minimize Unnecessary Re-Renders

**Bounding Box Animation**:
- Use `useRef` for smoothedBoxes instead of state to avoid re-render triggering
- Only update state when detection data changes, not every animation frame
- Use `requestAnimationFrame` for animation loop outside React render cycle

**Expected Impact**: Reduce CPU usage by 30-40% for camera overlay rendering

---

### Strategy 2: Efficient Database Queries

**Session Management**:
- Add indexes on `checked_out_at` and `last_activity_at` for fast filtering
- Use `WHERE checked_out_at IS NULL` index-optimized query
- Batch update last_activity_at instead of per-frame updates (every 5 seconds)

**Expected Impact**: Reduce database query time from 50ms to <10ms for active worker list

---

### Strategy 3: Alert Rate Limiting

**Alert Creation**:
- In-memory cache for last alert times (no database lookup needed)
- Skip alert creation logic entirely if rate limited
- Batch alert insertions if multiple workers in same zone

**Expected Impact**: Reduce database writes by 95% for persistent violations

---

### Strategy 4: Canvas Rendering Optimization

**Canvas Overlay**:
- Clamp DPR to max 2x (use 2x on 3x displays for 33% fewer pixels)
- Only re-allocate canvas when size changes
- Use `{ alpha: false }` context option for better performance
- Skip drawing when tab is hidden (Page Visibility API)

**Expected Impact**: Reduce canvas rendering CPU by 20-30%

---

### Strategy 5: Background Task Throttling

**Session Cleanup**:
- Run every 10 minutes instead of every minute (10x fewer queries)
- Use low-priority async task (doesn't block main event loop)
- Batch expire multiple sessions in single query

**Expected Impact**: Negligible CPU impact (<1% overhead)

---

## Conclusion

These four bugfixes address critical reliability and user experience issues in the ChemSafe PPE monitoring system. The implementations maintain Railway's performance constraints while significantly improving visual smoothness, data accuracy, alert reliability, and UI consistency. All fixes preserve existing functionality through careful preservation checking and comprehensive testing.
