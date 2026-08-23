# Bugfix Requirements Document: PPE & HazMon Performance Fixes

## Introduction

This document addresses four critical bugs affecting the PPE monitoring system and HazMon card display:

1. **Jittery bounding box animation** in DeviceCameraStream causing choppy visual experience despite smooth video
2. **Worker session persistence** after checkout, leaving stale data in admin monitoring dashboard
3. **Missing PPE violation alerts** in worker_alerts table from automated camera detection
4. **Potential layout issues** with HazMon card components (pending confirmation of specific manifestation)

These bugs impact real-time safety monitoring effectiveness and user experience. The fixes will improve visual smoothness, data accuracy, alert reliability, and UI consistency.

---

## Bug Analysis

### Current Behavior (Defect)

#### 1.1 Bounding Box Jittery Animation

**Bug Condition: C(X) = Box position changes > 25px between frames OR detection is null/stale**

1.1.1 WHEN a person moves more than 25 pixels between detection frames (every 1000ms) in DeviceCameraStream THEN the system creates a new tracking key instead of updating the existing box position

1.1.2 WHEN the `updateSmoothedBoxTargets()` function generates a key using `${class}-${round(box[0]/50)}-${round(box[1]/50)}` THEN boxes that shift by more than 25 pixels horizontally or vertically are treated as new detections

1.1.3 WHEN a "new" detection appears (due to key change) THEN the bounding box snaps to the new position immediately without interpolation, causing visible jitter

1.1.4 WHEN `startSmoothAnimation()` is called from `startFrameCapture()` THEN the `animate()` closure captures the `detection` state value at definition time, not the current live value

1.1.5 WHEN new detection data arrives after animation loop starts THEN the animation loop continues to reference stale/null detection data, causing rendering to freeze or use outdated box positions

1.1.6 WHEN box tracking keys reset frequently THEN the smooth interpolation system fails, producing a choppy/patchy visual effect despite the video stream being smooth

#### 1.2 Worker Session Persistence After Checkout

**Bug Condition: C(X) = Worker closes browser/app without clicking "Check Out" button**

1.2.1 WHEN a worker closes the browser or app without clicking the "Check Out" button THEN their session record remains in the `worker_zone_map` table indefinitely

1.2.2 WHEN a worker session remains in `worker_zone_map` without a `checked_out_at` timestamp THEN the admin monitoring dashboard continues to display them as "active" even though they have left

1.2.3 WHEN no automatic session expiry logic exists THEN stale worker sessions accumulate in the database over time

1.2.4 WHEN the current `checkOut()` function performs a hard DELETE on `worker_zone_map` THEN no historical record of checkout times or session duration is preserved

#### 1.3 Missing PPE Violation Alerts in worker_alerts

**Bug Condition: C(X) = PPE violation detected by camera system AND automatic alert creation is expected**

1.3.1 WHEN the PPE camera detection system identifies a violation through `/camera/detect-frame` endpoint THEN the system only writes to `ppe_events` table but not to `worker_alerts` table

1.3.2 WHEN admin expects workers to receive automatic safety alerts for PPE violations THEN workers do not receive notifications because no alert record is created in `worker_alerts`

1.3.3 WHEN manual alerts from admin dashboard are sent THEN they correctly insert into `worker_alerts` and trigger real-time notifications (this path works correctly)

1.3.4 WHEN Supabase Realtime replication is not enabled for `worker_alerts` table THEN even correctly inserted alerts may not trigger real-time notifications to workers

#### 1.4 HazMon Card Layout Issues

**Bug Condition: C(X) = Specific layout issue manifestation TBD (requires user confirmation)**

1.4.1 WHEN HazmonCardReveal modal is displayed with 3D perspective transforms (`perspective:1000`) without explicit `overflow-hidden` THEN the card may "leak" outside its container on some mobile browsers

1.4.2 WHEN FooterStat component displays long weakness/resistance text (e.g., "Certified explosive-rated storage, remote handling") with `line-clamp-2` THEN text truncation may appear awkward on small screens

1.4.3 WHEN canvas elements in camera overlay components (CameraPPEOverlay, PPELiveMonitor, DeviceCameraStream) have incorrect DPR calculations or sizing logic THEN bounding boxes may not align properly with video frames

---

### Expected Behavior (Correct)

#### 2.1 Smooth Bounding Box Animation

**Property: FOR ALL X WHERE isBugCondition(X), fixed system SHALL provide smooth visual interpolation**

2.1.1 WHEN a person moves any distance between detection frames THEN the system SHALL maintain consistent box tracking using a stable identifier that does not change based solely on position

2.1.2 WHEN `updateSmoothedBoxTargets()` generates tracking keys THEN the key generation algorithm SHALL use object class and approximate region (with larger tolerance, e.g., 100px grids) to maintain identity across small movements

2.1.3 WHEN detection data updates arrive THEN the animation loop SHALL reference the current live detection state, not a stale closure-captured value

2.1.4 WHEN bounding boxes transition between positions THEN the system SHALL interpolate smoothly using lerp with appropriate smoothing factor (0.15-0.25) to balance responsiveness and smoothness

2.1.5 WHEN the detection interval is 1000ms (1 second per frame) THEN the visual animation SHALL run at 60fps using `requestAnimationFrame` to interpolate between detection updates

2.1.6 WHEN a tracked object disappears from detection for 2+ consecutive frames THEN the system SHALL fade out the box smoothly before removing it from rendering

#### 2.2 Automatic Worker Session Expiry

**Property: FOR ALL X WHERE worker session is inactive, system SHALL automatically expire and clean up**

2.2.1 WHEN a worker session has no PPE detection updates for a configurable timeout period (default: 30 minutes) THEN the system SHALL automatically mark the session as expired

2.2.2 WHEN a worker session is marked as expired or checkout is completed THEN the system SHALL set `checked_out_at` timestamp instead of hard-deleting the record

2.2.3 WHEN the admin monitoring dashboard loads active workers THEN the system SHALL query only sessions where `checked_out_at IS NULL` or `checked_out_at` is within the last 5 minutes

2.2.4 WHEN session history is needed for analytics or compliance THEN the system SHALL preserve checkout timestamps and session duration in the database

2.2.5 WHEN a background cleanup task runs (e.g., every 10 minutes) THEN the system SHALL identify and expire stale sessions that exceed the inactivity timeout

#### 2.3 Automatic PPE Violation Alerts

**Property: FOR ALL X WHERE PPE violation is detected, system SHALL create alert records**

2.3.1 WHEN the `/camera/detect-frame` endpoint identifies a PPE violation (compliance_status = "violation") THEN the system SHALL insert a record into both `ppe_events` AND `worker_alerts` tables

2.3.2 WHEN a PPE violation alert is created in `worker_alerts` THEN the alert SHALL include worker_id, zone_id, alert_type ("danger"), message describing the specific PPE violation, and timestamp

2.3.3 WHEN Supabase Realtime is configured THEN the `worker_alerts` table SHALL have replication enabled to support real-time notifications

2.3.4 WHEN a worker has an active session THEN they SHALL receive real-time notifications for alerts within 1 second of alert creation

2.3.5 WHEN the same PPE violation persists across multiple detection frames THEN the system SHALL implement rate limiting (e.g., max 1 alert per worker per violation type per 5 minutes) to avoid alert flooding

#### 2.4 Robust HazMon Card Layout

**Property: FOR ALL X WHERE card is displayed, layout SHALL remain contained and readable**

2.4.1 WHEN HazmonCardReveal modal uses 3D perspective transforms THEN the parent container SHALL include `overflow-hidden` or appropriate clipping to prevent visual leakage

2.4.2 WHEN FooterStat displays long text content THEN the component SHALL use `line-clamp` with appropriate max-width constraints or alternative layout (icon-only, tooltip on hover) for small screens

2.4.3 WHEN canvas elements are used for camera overlays THEN the sizing logic SHALL correctly account for DPR (device pixel ratio), container dimensions, and video aspect ratio using object-cover calculations

2.4.4 WHEN bounding boxes are drawn on canvas overlays THEN the coordinate transformation SHALL accurately map from native video resolution to displayed canvas coordinates

---

### Unchanged Behavior (Regression Prevention)

**Property: FOR ALL X WHERE ¬isBugCondition(X), system SHALL CONTINUE TO function as before**

3.1.1 WHEN detection data for static or slowly-moving objects arrives THEN the system SHALL CONTINUE TO display accurate bounding boxes without introducing new jitter

3.1.2 WHEN a worker manually clicks the "Check Out" button THEN the system SHALL CONTINUE TO remove them from active monitoring dashboard immediately

3.1.3 WHEN admin sends a manual alert through AdminLiveMonitoring interface THEN the system SHALL CONTINUE TO insert into `worker_alerts` and trigger real-time notifications correctly

3.1.4 WHEN PPE detection correctly identifies compliant workers THEN the system SHALL CONTINUE TO create only `ppe_events` records without creating unnecessary alerts

3.1.5 WHEN HazMon cards are displayed on desktop screens with adequate space THEN the layout SHALL CONTINUE TO render correctly without modification

3.1.6 WHEN real-time Supabase subscriptions for `worker_zone_map` and `ppe_events` receive updates THEN the admin dashboard SHALL CONTINUE TO refresh automatically

3.1.7 WHEN camera streams (both device and MJPEG proxy) are functioning correctly THEN the video feed quality and frame rate SHALL CONTINUE TO match current performance

3.1.8 WHEN interpolation smoothing factor is applied to bounding boxes THEN object detection accuracy metrics (precision, recall) SHALL CONTINUE TO remain unchanged as interpolation is visual-only

3.1.9 WHEN the detection inference interval is 1000ms (1 second) THEN the system SHALL CONTINUE TO use this interval for backend processing, with only the visual rendering loop running at higher frequency

3.1.10 WHEN worker session data is queried for historical analytics or compliance reporting THEN the system SHALL CONTINUE TO provide accurate check-in/check-out times and session metadata

---

## Bug Condition Methodology

### Bug 1: Jittery Bounding Box Animation

**Bug Condition Function:**
```pascal
FUNCTION isBugCondition(X)
  INPUT: X of type {position_delta: number, tracking_key: string, detection_state: object}
  OUTPUT: boolean
  
  RETURN (
    X.position_delta > 25 OR 
    X.tracking_key_changed = TRUE OR
    X.detection_state = NULL OR
    X.detection_state_is_stale = TRUE
  )
END FUNCTION
```

**Property Specification:**
```pascal
// Property: Fix Checking - Smooth Box Tracking
FOR ALL X WHERE isBugCondition(X) DO
  result ← renderBoundingBox'(X)
  ASSERT result.interpolated_smoothly = TRUE AND
         result.tracking_maintained = TRUE AND
         result.uses_current_detection = TRUE AND
         result.visual_jitter = FALSE
END FOR
```

**Counterexample:**
```typescript
// Current buggy behavior
const movement = { 
  position_delta: 30,  // Person moved 30 pixels
  old_key: "Person-4-10", 
  new_key: "Person-5-10",  // Key changed!
  result: "Box snaps to new position, visible jitter"
}
```

---

### Bug 2: Worker Session Persistence

**Bug Condition Function:**
```pascal
FUNCTION isBugCondition(X)
  INPUT: X of type {worker_session: object, browser_state: string}
  OUTPUT: boolean
  
  RETURN (
    X.browser_state = "CLOSED_WITHOUT_CHECKOUT" OR
    X.worker_session.last_activity_age > TIMEOUT_THRESHOLD
  )
END FUNCTION
```

**Property Specification:**
```pascal
// Property: Fix Checking - Automatic Session Cleanup
FOR ALL X WHERE isBugCondition(X) DO
  result ← manageWorkerSession'(X)
  ASSERT result.session_expired = TRUE AND
         result.checked_out_at != NULL AND
         result.visible_in_admin_dashboard = FALSE AND
         result.historical_data_preserved = TRUE
END FOR
```

**Counterexample:**
```typescript
// Current buggy behavior
const staleSession = {
  worker_id: "abc123",
  checked_in_at: "2024-01-15T08:00:00Z",
  checked_out_at: null,  // Never set!
  last_activity: "2024-01-15T16:30:00Z",  // 8 hours ago
  result: "Still shows as 'active' in admin dashboard"
}
```

---

### Bug 3: Missing PPE Violation Alerts

**Bug Condition Function:**
```pascal
FUNCTION isBugCondition(X)
  INPUT: X of type {detection_result: object, alert_source: string}
  OUTPUT: boolean
  
  RETURN (
    X.detection_result.compliance_status = "violation" AND
    X.alert_source = "AUTOMATED_CAMERA_DETECTION"
  )
END FUNCTION
```

**Property Specification:**
```pascal
// Property: Fix Checking - Create Alert Records
FOR ALL X WHERE isBugCondition(X) DO
  result ← handlePPEViolation'(X)
  ASSERT result.ppe_events_created = TRUE AND
         result.worker_alerts_created = TRUE AND
         result.realtime_notification_sent = TRUE AND
         result.rate_limit_respected = TRUE
END FOR
```

**Counterexample:**
```typescript
// Current buggy behavior
const violationDetection = {
  worker_id: "worker123",
  compliance_status: "violation",
  violations: ["missing_helmet"],
  source: "camera_detection",
  ppe_events_record: "created ✓",
  worker_alerts_record: "NOT created ✗",  // Bug!
  worker_notification: "never received"
}
```

---

### Bug 4: HazMon Card Layout Issues

**Bug Condition Function:**
```pascal
FUNCTION isBugCondition(X)
  INPUT: X of type {viewport: object, content_length: number, transform_3d: boolean}
  OUTPUT: boolean
  
  RETURN (
    (X.viewport.width < 375 AND X.content_length > 50) OR
    (X.transform_3d = TRUE AND X.overflow_clipping = FALSE) OR
    (X.canvas_dpr_mismatch = TRUE)
  )
END FUNCTION
```

**Property Specification:**
```pascal
// Property: Fix Checking - Contained Responsive Layout
FOR ALL X WHERE isBugCondition(X) DO
  result ← renderHazMonCard'(X)
  ASSERT result.contained_within_bounds = TRUE AND
         result.text_truncated_gracefully = TRUE AND
         result.canvas_coordinates_accurate = TRUE AND
         result.no_overflow_leakage = TRUE
END FOR
```

**Counterexample:**
```typescript
// Potential buggy behavior (TBD confirmation)
const layoutIssue = {
  viewport: { width: 360, height: 640 },
  weakness_text: "Certified explosive-rated storage, remote handling protocol",
  text_length: 67,
  line_clamp: 2,
  result: "Text awkwardly truncated mid-word, ellipsis barely visible"
}
```

---

## Implementation Notes

### Performance Considerations

- **Bounding box smoothing:** Uses `requestAnimationFrame` (60fps) for visual interpolation while maintaining 1fps detection interval for backend inference
- **Session cleanup:** Background task should run at low priority (e.g., every 10 minutes) to avoid impacting real-time detection performance
- **Alert rate limiting:** Prevents alert flooding while ensuring critical violations are always communicated

### Database Schema Changes Required

```sql
-- Add checkout tracking to worker_zone_map
ALTER TABLE worker_zone_map 
ADD COLUMN checked_out_at timestamptz DEFAULT NULL,
ADD COLUMN session_duration_minutes integer GENERATED ALWAYS AS 
  (EXTRACT(EPOCH FROM (checked_out_at - checked_in_at)) / 60) STORED;

-- Index for efficient active session queries
CREATE INDEX idx_worker_zone_map_active 
ON worker_zone_map(checked_out_at) 
WHERE checked_out_at IS NULL;
```

### Testing Strategy

1. **Visual regression testing:** Record video of bounding box movement before/after fix to verify smoothness improvement
2. **Session expiry testing:** Simulate browser close without checkout, verify auto-cleanup triggers within expected timeout
3. **Alert integration testing:** Trigger PPE violations via test camera feed, verify alerts appear in both `ppe_events` and `worker_alerts`
4. **Layout testing:** Test HazMon card on various viewport sizes (320px to 1920px) to verify responsive behavior

