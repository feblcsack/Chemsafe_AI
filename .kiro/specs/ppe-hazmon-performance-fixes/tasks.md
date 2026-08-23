# Implementation Plan: PPE & HazMon Performance Fixes

## Overview

This implementation plan addresses four critical bugs in the ChemSafe PPE monitoring system:
1. **Jittery bounding box animation** - Choppy visual rendering in DeviceCameraStream
2. **Worker session persistence** - Stale sessions after workers leave without checkout
3. **Missing PPE violation alerts** - Automated camera detection doesn't notify workers
4. **HazMon card layout issues** - 3D transform overflow and text truncation problems

Each bug follows the exploratory bugfix workflow:
- **Explore**: Write tests BEFORE fix to understand the bug (Bug Condition)
- **Preserve**: Write tests for non-buggy behavior (Preservation Requirements)
- **Implement**: Apply the fix with understanding (Expected Behavior)
- **Validate**: Verify fix works and doesn't break anything

---

## Tasks

- [x] 1. Write bug condition exploration test for bounding box jitter
  - **Property 1: Bug Condition** - Jittery Bounding Box Animation on Movement
  - **CRITICAL**: This test MUST FAIL on unfixed code - failure confirms the bug exists
  - **DO NOT attempt to fix the test or the code when it fails**
  - **NOTE**: This test encodes the expected behavior - it will validate the fix when it passes after implementation
  - **GOAL**: Surface counterexamples that demonstrate the jitter bug exists
  - **Test Approach**: Manual visual testing with screen recording at 60fps or automated Playwright test
  - **Test Setup**:
    1. Open DeviceCameraStream component in browser at http://localhost:3000/admin/dashboard
    2. Start device camera stream with person in frame
    3. Enable Chrome DevTools Performance recording (60fps capture)
    4. Have person walk across frame naturally (~30-40px per second)
  - **Test Cases**:
    1. Movement Test: Person moves >25px between 1-second detection frames → EXPECT: Box snaps instead of smooth interpolation
    2. Tracking Key Test: Inspect tracking key in console logs → EXPECT: Key changes from 'Person-8-6' to 'Person-9-6' for 30px movement
    3. Stale Closure Test: Add console.log in `startSmoothAnimation()` to log detection timestamp → EXPECT: Logs show animation using old detection data
    4. Disappearance Test: Person turns away briefly → EXPECT: Box vanishes instantly without fade-out
  - **File to Test**: `frontend/src/components/DeviceCameraStream.tsx` (lines 198, 223, updateSmoothedBoxTargets function)
  - **EXPECTED OUTCOME**: All tests FAIL (confirms bug exists)
  - **Document Counterexamples**:
    - "Person at x=400 moves to x=430 → tracking key: 'Person-8-6' → 'Person-9-6' → box snaps to new position"
    - "Animation frame logs: 'Using detection from 2024-01-15T10:30:15Z' while current detection is 10:30:17Z"
    - "Person rotates away → detection.detections array empty → box removed instantly, no fade"
  - Mark task complete when test is documented and failures confirmed
  - _Requirements: 1.1.1, 1.1.2, 1.1.3, 1.1.4, 1.1.5, 1.1.6_

- [-] 2. Write preservation property tests for bounding box smoothness (BEFORE implementing fix)
  - **Property 2: Preservation** - Static and Slow-Moving Objects Continue Smooth Rendering
  - **IMPORTANT**: Follow observation-first methodology
  - **Test Setup**:
    1. Open DeviceCameraStream with person standing still or moving slowly (<25px per second)
    2. Record baseline behavior on UNFIXED code
  - **Test Cases**:
    1. Static Object Test: Person stands completely still → boxes remain stable with no position changes
    2. Slow Movement Test: Person shifts weight slightly (10-20px over 1 second) → boxes update smoothly without jitter
    3. Position Accuracy Test: Measure box coordinates vs actual object position → boxes align within ±5px tolerance
  - **Observation Documentation**:
    - "Static person: tracking key 'Person-8-10' stable for 30 seconds, no box movement"
    - "Small shift (15px): box moves smoothly, no snapping observed"
    - "Box position accuracy: helmet box center within 3px of actual helmet center"
  - **File to Test**: `frontend/src/components/DeviceCameraStream.tsx`
  - **EXPECTED OUTCOME**: Tests PASS on unfixed code (confirms baseline behavior to preserve)
  - Write property-based test assertion: `FOR ALL movements WHERE position_delta ≤ 25px, rendering SHALL be smooth without jitter`
  - Mark task complete when baseline behavior is documented and tests pass on unfixed code
  - _Requirements: 3.1.1, 3.1.8, 3.1.9_

- [~] 3. Fix bounding box jitter in DeviceCameraStream

  - [ ] 3.1 Implement tracking key and interpolation fixes
    - **File**: `frontend/src/components/DeviceCameraStream.tsx`
    - **Change 1: Increase tracking key grid tolerance** (line ~198 in updateSmoothedBoxTargets):
      ```typescript
      // BEFORE: const key = `${det.class}-${Math.round(det.box[0]/50)}-${Math.round(det.box[1]/50)}`;
      // AFTER:
      const key = `${det.class}-${Math.round(det.box[0]/100)}-${Math.round(det.box[1]/100)}`;
      ```
      - **Rationale**: 100px grid allows ±50px movement before key change, reducing tracking loss
    - **Change 2: Fix stale closure with useRef** (line ~66):
      ```typescript
      // Add after line 66:
      const detectionRef = useRef<PPEDetection | null>(null);
      ```
    - **Change 3: Sync ref with state** (in startFrameCapture, after setDetection calls ~223):
      ```typescript
      setDetection(data);
      detectionRef.current = data;  // Keep ref synced
      ```
    - **Change 4: Use ref in animation loop** (line ~223 in startSmoothAnimation):
      ```typescript
      // BEFORE: if (!detection || !videoRef.current || !canvasRef.current) {
      // AFTER:
      if (!detectionRef.current || !videoRef.current || !canvasRef.current) {
      ```
      - **Rationale**: useRef provides stable reference to current detection data
    - **Verification**: Smoothing factor at line ~235 is already 0.2 (optimal, no change needed)
    - **Testing**: After changes, run DeviceCameraStream and verify tracking keys remain stable during movement
    - _Bug_Condition: position_delta > 25 OR tracking_key_changed OR detection_state_is_stale_
    - _Expected_Behavior: Smooth 60fps interpolation with stable tracking keys using 100px grid_
    - _Preservation: Static/slow-moving objects continue smooth rendering_
    - _Requirements: 2.1.1, 2.1.2, 2.1.3, 2.1.4, 3.1.1, 3.1.8_

  - [ ] 3.2 Add smooth fade-out for disappeared objects
    - **File**: `frontend/src/components/DeviceCameraStream.tsx`
    - **Change 1: Add opacity field to SmoothedBox interface** (line ~23):
      ```typescript
      interface SmoothedBox {
        current: number[];
        target: number[];
        class: string;
        confidence: number;
        opacity?: number;          // Add this field
        lastSeenTime?: number;     // Add this field
      }
      ```
    - **Change 2: Modify updateSmoothedBoxTargets** (line ~198) to track disappearances:
      ```typescript
      function updateSmoothedBoxTargets(detectionData: PPEDetection) {
        const newBoxes = new Map<string, SmoothedBox>();
        const currentTime = Date.now();
        
        // Mark all current boxes as "not seen this frame"
        smoothedBoxesRef.current.forEach((box) => {
          box.lastSeenTime = box.lastSeenTime || currentTime;
        });
      
        detectionData.detections.forEach((det) => {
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
    - **Change 3: Render with opacity** (line ~270-330 in drawSmoothedOverlay):
      ```typescript
      // Add before drawing each box:
      ctx.globalAlpha = smoothedBox.opacity || 1.0;
      
      // ... existing drawing code ...
      
      // Reset after drawing:
      ctx.globalAlpha = 1.0;
      ```
    - **Testing**: Person turns away briefly → box should fade out over 500ms instead of vanishing instantly
    - _Bug_Condition: Object disappears from detection for 2+ consecutive frames_
    - _Expected_Behavior: Box fades smoothly over 500ms before removal_
    - _Requirements: 2.1.5, 2.1.6_

  - [ ] 3.3 Verify bug condition exploration test now passes
    - **Property 1: Expected Behavior** - Smooth Bounding Box Tracking After Fix
    - **IMPORTANT**: Re-run the SAME test from task 1 - do NOT write a new test
    - The test from task 1 encodes the expected behavior
    - When this test passes, it confirms the expected behavior is satisfied
    - **Test Execution**:
      1. Open DeviceCameraStream with fixed code
      2. Re-run all test cases from task 1
      3. Record results and compare to unfixed behavior
    - **Verification Criteria**:
      - Person movement >25px → boxes interpolate smoothly at 60fps, NO snaps
      - Tracking keys remain stable: 'Person-8-10' persists through 40px movement
      - Animation loop uses current detection data (verify with console logs)
      - Person turns away → boxes fade out over ~500ms, no instant disappearance
    - **Performance Check**: Open Chrome DevTools Performance tab, verify 60fps rendering
    - **EXPECTED OUTCOME**: All test cases PASS (confirms bug is fixed)
    - Document improvements:
      - "Before: 30px movement caused snap | After: smooth interpolation"
      - "Before: tracking key reset on movement | After: key stable for 100px"
      - "Before: stale detection data | After: current data used"
      - "Before: instant disappearance | After: 500ms fade-out"
    - _Requirements: 2.1.1, 2.1.2, 2.1.3, 2.1.4, 2.1.5, 2.1.6_

  - [ ] 3.4 Verify preservation tests still pass
    - **Property 2: Preservation** - No Regression for Static/Slow-Moving Objects
    - **IMPORTANT**: Re-run the SAME tests from task 2 - do NOT write new tests
    - **Test Execution**:
      1. Re-run all preservation test cases from task 2 on FIXED code
      2. Compare results to baseline documented in task 2
    - **Verification Criteria**:
      - Static objects render stable without jitter (same as before)
      - Slow movements (<25px) update smoothly (same as before)
      - Box positions accurately match object positions (±5px tolerance maintained)
    - **Regression Check**: No new visual artifacts, jitter, or lag introduced
    - **EXPECTED OUTCOME**: All preservation tests PASS (confirms no regressions)
    - Document preservation:
      - "Static person: still stable, no jitter introduced"
      - "Slow shift (15px): still smooth, no change in behavior"
      - "Position accuracy: maintained within 3px tolerance"
    - Confirm all tests still pass after fix (no regressions introduced)
    - _Requirements: 3.1.1, 3.1.8, 3.1.9_

- [ ] 4. Write bug condition exploration test for worker session persistence
  - **Property 1: Bug Condition** - Stale Sessions Persist After Browser Close
  - **CRITICAL**: This test MUST FAIL on unfixed code - failure confirms the bug exists
  - **DO NOT attempt to fix the test or the code when it fails**
  - **NOTE**: This test encodes the expected behavior - it will validate the fix when it passes after implementation
  - **GOAL**: Surface counterexamples that demonstrate stale session bug exists
  - **Test Approach**: Integration test with Supabase database queries
  - **Test Setup**:
    1. Create test worker account or use existing worker
    2. Access worker dashboard and check in to a zone
    3. Note the check-in timestamp and worker_id
  - **Test Cases**:
    1. Browser Close Test:
       - Worker checks in via /worker/dashboard
       - Close browser tab WITHOUT clicking "Check Out" button
       - Wait 35 minutes
       - Query Supabase: `SELECT * FROM worker_zone_map WHERE worker_id = 'test-worker'`
       - EXPECT: Row exists with checked_in_at but NO checked_out_at
       - Open admin dashboard at /admin/dashboard
       - EXPECT: Worker still shows as "active" 35+ minutes after browser close
    2. Checkout Data Loss Test:
       - Worker checks in, then manually clicks "Check Out"
       - Query database immediately after
       - EXPECT: Row is DELETED (not just updated) - historical data lost
    3. Schema Test:
       - Query: `SELECT column_name FROM information_schema.columns WHERE table_name = 'worker_zone_map'`
       - EXPECT: NO 'checked_out_at' column exists (only 'checked_in_at')
  - **File/System to Test**: Supabase database schema, `frontend/src/app/worker/dashboard/page.tsx`
  - **EXPECTED OUTCOME**: All tests FAIL (confirms bug exists)
  - **Document Counterexamples**:
    - "Worker 'abc123' checked in at T+0, browser closed at T+5min, query at T+40min: row still exists, checked_out_at = null, admin dashboard shows 'Active'"
    - "Manual checkout performs DELETE operation → SELECT returns no rows → session history lost"
    - "Database schema missing 'checked_out_at' column → cannot track checkout times"
  - Mark task complete when test is documented and failures confirmed
  - _Requirements: 1.2.1, 1.2.2, 1.2.3, 1.2.4_

- [ ] 5. Write preservation property tests for worker session management (BEFORE implementing fix)
  - **Property 2: Preservation** - Manual Checkout Continues to Work Immediately
  - **IMPORTANT**: Follow observation-first methodology
  - **Test Setup**:
    1. Worker checks in to zone via /worker/dashboard
    2. Document current checkout behavior on UNFIXED code
  - **Test Cases**:
    1. Manual Checkout Speed Test:
       - Click "Check Out" button
       - Measure time until worker disappears from admin dashboard
       - EXPECT: Removal within 1-2 seconds (acceptable baseline)
    2. Checkout Behavior Test:
       - Before checkout: Query `SELECT * FROM worker_zone_map WHERE worker_id = 'test-worker'`
       - Click "Check Out"
       - After checkout: Query again
       - Document: Does row get DELETED or UPDATED? (likely DELETE)
    3. Multi-Zone Test:
       - Worker checks into Zone A and Zone B
       - Checkout from Zone A only
       - EXPECT: Zone B session unaffected
    4. Re-Check-In Test:
       - Worker checks out
       - Worker checks in again immediately
       - EXPECT: New session created successfully
  - **Observation Documentation**:
    - "Manual checkout removes worker from dashboard in ~1 second"
    - "Checkout operation: DELETE FROM worker_zone_map (row removed entirely)"
    - "Multi-zone: checkout affects only specified zone session"
    - "Re-check-in: new row created with new checked_in_at timestamp"
  - **EXPECTED OUTCOME**: Tests document baseline behavior (may reveal data loss issue)
  - Write property: `FOR ALL manual checkout actions, worker SHALL be removed from dashboard within 2 seconds`
  - Mark task complete when baseline behavior is documented
  - _Requirements: 3.1.2, 3.1.10_

- [ ] 6. Database schema migration for worker session expiry

  - [ ] 6.1 Create and apply database migration
    - **File**: Create new migration SQL script (can be applied via Supabase SQL Editor)
    - **Migration Script**:
      ```sql
      -- Add checked_out_at column to track session end time
      ALTER TABLE worker_zone_map 
      ADD COLUMN IF NOT EXISTS checked_out_at timestamptz DEFAULT NULL;
      
      -- Add last_activity_at column to track PPE detection activity
      ALTER TABLE worker_zone_map 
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
    - **Apply Migration**:
      1. Open Supabase Dashboard → SQL Editor
      2. Paste migration script
      3. Run query
      4. Verify success message
    - **Verify Migration**:
      ```sql
      -- Check new columns exist
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns 
      WHERE table_name = 'worker_zone_map'
      ORDER BY ordinal_position;
      
      -- Check indexes created
      SELECT indexname, indexdef 
      FROM pg_indexes 
      WHERE tablename = 'worker_zone_map';
      ```
    - **Expected Results**: 
      - checked_out_at (timestamp with time zone, nullable)
      - last_activity_at (timestamp with time zone, nullable)
      - session_duration_minutes (integer, nullable, generated)
      - Indexes: idx_worker_zone_map_active, idx_worker_zone_map_history
    - _Bug_Condition: Database lacks columns for session tracking_
    - _Expected_Behavior: Schema supports checkout timestamps and activity tracking_
    - _Requirements: 2.2.2, 2.2.3, 2.2.4, 2.2.5_

- [ ] 7. Implement backend session expiry logic

  - [ ] 7.1 Add last_activity_at tracking in detect_frame endpoint
    - File: `backend/routers/camera_monitor.py`
    - In `detect_frame()` function after logging PPE events (line ~240-251), add:
      ```python
      # Update last_activity_at for worker session
      supabase.table("worker_zone_map").update({
          "last_activity_at": datetime.now().isoformat()
      }).eq("worker_id", worker_id).eq("zone_id", zone_id).execute()
      ```
    - _Requirements: 2.2.1_

  - [ ] 7.2 Implement background session cleanup task
    - File: `backend/routers/camera_monitor.py`
    - Add module-level configuration:
      ```python
      SESSION_TIMEOUT_MINUTES = int(os.getenv("SESSION_TIMEOUT_MINUTES", "30"))
      SESSION_CLEANUP_INTERVAL_S = int(os.getenv("SESSION_CLEANUP_INTERVAL_S", "600"))
      ```
    - Create async function `cleanup_stale_sessions()`:
      - Run infinite loop with `asyncio.sleep(CLEANUP_INTERVAL_S)`
      - Query sessions where `checked_out_at IS NULL`
      - Calculate timeout threshold: `datetime.now() - timedelta(minutes=TIMEOUT_MINUTES)`
      - For each session with `last_activity_at < timeout_threshold`:
        - Update: `supabase.table("worker_zone_map").update({"checked_out_at": datetime.now().isoformat()}).eq("worker_id", worker_id).execute()`
      - Log expired session count
    - _Bug_Condition: Worker session with last_activity_age > TIMEOUT_THRESHOLD_
    - _Expected_Behavior: System automatically sets checked_out_at timestamp within 10 minutes_
    - _Preservation: Manual checkout continues to work immediately_
    - _Requirements: 2.2.1, 2.2.2, 2.2.4, 3.1.2_

  - [ ] 7.3 Start cleanup task on app startup
    - File: `backend/main.py`
    - In `startup_event()` function, add:
      ```python
      from routers.camera_monitor import cleanup_stale_sessions
      asyncio.create_task(cleanup_stale_sessions())
      print("✅ Session cleanup task started")
      ```
    - _Requirements: 2.2.4_

- [ ] 8. Update frontend for session expiry

  - [ ] 8.1 Update AdminLiveMonitoring to filter by checked_out_at
    - File: `frontend/src/components/AdminLiveMonitoring.tsx`
    - In `loadMonitoringData()` function (line ~103-114), update query:
      ```typescript
      const { data: workers, error: workersError } = await supabase
        .from("worker_zone_map")
        .select(`...`)
        .in("zone_id", zoneIds)
        .is("checked_out_at", null)  // Only active sessions
        .not("worker_id", "is", null)
        .not("checked_in_at", "is", null");
      ```
    - _Bug_Condition: Admin dashboard query doesn't filter by checked_out_at_
    - _Expected_Behavior: Dashboard only shows sessions where checked_out_at IS NULL_
    - _Requirements: 2.2.3_

  - [ ] 8.2 Change worker checkout from DELETE to UPDATE
    - File: Find worker dashboard checkout function (likely `frontend/src/app/worker/dashboard/page.tsx`)
    - Locate `checkOut()` or similar function
    - Replace hard DELETE with soft checkout:
      ```typescript
      // BEFORE: await supabase.from("worker_zone_map").delete().eq("worker_id", workerId);
      // AFTER:
      const { error } = await supabase
        .from("worker_zone_map")
        .update({ checked_out_at: new Date().toISOString() })
        .eq("worker_id", workerId)
        .eq("zone_id", zoneId);
      ```
    - _Preservation: Manual checkout removes worker from dashboard within 1 second_
    - _Requirements: 2.2.2, 3.1.2_

  - [ ] 8.3 Verify bug condition exploration test now passes
    - **Property 1: Expected Behavior** - Automatic Session Expiry After Fix
    - **IMPORTANT**: Re-run the SAME test from task 4 - do NOT write a new test
    - The test from task 4 encodes the expected behavior
    - When this test passes, it confirms the expected behavior is satisfied
    - Run bug condition exploration test from step 4 on FIXED code
    - Verify: Worker session without checkout expires within 40 minutes (30min timeout + 10min cleanup interval)
    - Verify: Admin dashboard no longer shows expired sessions
    - Verify: `checked_out_at` timestamp is set automatically
    - Verify: Session history preserved with duration calculated
    - **EXPECTED OUTCOME**: Test PASSES (confirms bug is fixed)
    - _Requirements: 2.2.1, 2.2.2, 2.2.3, 2.2.4, 2.2.5_

  - [ ] 8.4 Verify preservation tests still pass
    - **Property 2: Preservation** - Manual Checkout Still Works Immediately
    - **IMPORTANT**: Re-run the SAME tests from task 5 - do NOT write new tests
    - Run preservation property tests from step 5 on FIXED code
    - Verify: Manual checkout removes worker from dashboard within 1 second
    - Verify: Checkout sets `checked_out_at` timestamp instead of DELETE
    - Verify: Other zone sessions unaffected by checkout
    - Verify: Re-check-in creates new session correctly
    - **EXPECTED OUTCOME**: Tests PASS (confirms no regressions)

- [ ] 9. Write bug condition exploration test for missing PPE violation alerts
  - **Property 1: Bug Condition** - Camera Detection Violations Don't Create Alerts
  - **CRITICAL**: This test MUST FAIL on unfixed code - failure confirms the bug exists
  - **DO NOT attempt to fix the test or the code when it fails**
  - **NOTE**: This test encodes the expected behavior - it will validate the fix when it passes after implementation
  - **GOAL**: Surface counterexamples that demonstrate missing alerts bug exists
  - **Test Approach**: Integration test with camera detection and database queries
  - Test that PPE violation from `/camera/detect-frame` creates `ppe_events` but NOT `worker_alerts` (from Bug Condition: `compliance_status = "violation" AND alert_source = "AUTOMATED_CAMERA_DETECTION"`)
  - Test that worker dashboard receives no notification despite violation detected
  - Test that manual admin alert DOES create `worker_alerts` and notification (baseline comparison)
  - Test implementation:
    1. Set up test zone with worker checked in
    2. Send frame with PPE violation to `/camera/detect-frame` endpoint
    3. Query `ppe_events` table - should have violation record
    4. Query `worker_alerts` table - should be empty
    5. Check worker dashboard for notification - should see nothing
    6. Send manual alert via admin dashboard
    7. Query `worker_alerts` - should have record
    8. Check worker dashboard - should receive notification
  - Run test on UNFIXED code
  - **EXPECTED OUTCOME**: Test FAILS - automated violations don't create alerts (this is correct - it proves the bug exists)
  - Document counterexamples found:
    - "Camera detects missing helmet → `ppe_events` row created → `worker_alerts` empty → worker receives no notification"
    - "Manual admin alert → `worker_alerts` row created → worker receives notification within 1 second"
  - Mark task complete when test is written, run, and failure is documented
  - _Requirements: 1.3.1, 1.3.2, 1.3.3_

- [ ] 10. Write preservation property tests for PPE alert system (BEFORE implementing fix)
  - **Property 2: Preservation** - Compliant Workers and Manual Alerts Continue Working
  - **IMPORTANT**: Follow observation-first methodology
  - Observe: Camera detects compliant worker (all PPE present) → only `ppe_events` created, no alert on unfixed code
  - Observe: Admin sends manual alert → `worker_alerts` created with custom message → worker receives notification on unfixed code
  - Write property-based test: for all compliant detections, system SHALL create only `ppe_events` without alerts
  - Write test: Manual alerts SHALL continue to insert into `worker_alerts` with admin message
  - Write test: Alert types "info", "warning", "danger" SHALL all work correctly
  - Verify tests pass on UNFIXED code
  - **EXPECTED OUTCOME**: Tests PASS (confirms baseline behavior to preserve)
  - Mark task complete when tests are written, run, and passing on unfixed code
  - _Requirements: 3.1.3, 3.1.4_

- [ ] 11. Implement automatic PPE violation alerts

  - [ ] 11.1 Add alert rate limiting logic
    - File: `backend/routers/camera_monitor.py`
    - Add module-level cache and configuration:
      ```python
      _last_alert_times: Dict[str, datetime] = {}
      ALERT_RATE_LIMIT_MINUTES = int(os.getenv("ALERT_RATE_LIMIT_MINUTES", "5"))
      ```
    - Create function `should_send_alert(worker_id: str, violation_type: str) -> bool`:
      - Check if `worker_id:violation_type` key exists in cache
      - Calculate time since last alert
      - Return False if < ALERT_RATE_LIMIT_MINUTES
      - Update cache and return True if enough time passed
    - _Requirements: 2.3.4_

  - [ ] 11.2 Modify detect_frame to create worker alerts on violation
    - File: `backend/routers/camera_monitor.py`
    - In `detect_frame()` function after logging PPE events (line ~240-251), add:
      ```python
      # Create alert on violation (with rate limiting)
      if status == "violation" and result['violations']:
          for violation in result['violations']:
              if should_send_alert(worker_id, violation):
                  violation_name = violation.replace("missing_", "").replace("_", " ").title()
                  alert_message = f"⚠️ PPE Violation Detected: Missing {violation_name}. Please equip immediately for your safety."
                  
                  try:
                      supabase.table("worker_alerts").insert({
                          "worker_id": worker_id,
                          "zone_id": zone_id,
                          "alert_type": "danger",
                          "message": alert_message,
                          "sent_by": None,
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
      ```
    - _Bug_Condition: PPE violation detected with compliance_status = "violation" AND alert_source = "AUTOMATED_CAMERA_DETECTION"_
    - _Expected_Behavior: System inserts into both ppe_events AND worker_alerts with rate limiting_
    - _Preservation: Compliant workers continue to create only ppe_events without alerts_
    - _Requirements: 2.3.1, 2.3.2, 2.3.4, 2.3.5, 3.1.4_

  - [ ] 11.3 Enable Supabase Realtime for worker_alerts table
    - Access Supabase SQL editor at https://supabase.com/dashboard/project/[project-id]/sql
    - Run SQL command:
      ```sql
      ALTER PUBLICATION supabase_realtime ADD TABLE worker_alerts;
      ```
    - Verify replication enabled:
      ```sql
      SELECT * FROM pg_publication_tables WHERE pubname = 'supabase_realtime';
      ```
    - Confirm `worker_alerts` appears in results
    - _Requirements: 2.3.3_

  - [ ] 11.4 Verify worker dashboard alert subscription exists
    - File: Check `frontend/src/app/worker/dashboard/page.tsx`
    - Verify Supabase Realtime subscription for `worker_alerts` table exists
    - Expected code pattern:
      ```typescript
      const alertChannel = supabase.channel('worker-alerts')
        .on('postgres_changes', {
          event: 'INSERT',
          schema: 'public',
          table: 'worker_alerts',
          filter: `worker_id=eq.${workerId}`
        }, (payload) => {
          showAlertNotification(payload.new);
        })
        .subscribe();
      ```
    - If subscription missing, add it following existing real-time patterns
    - _Requirements: 2.3.5_

  - [ ] 11.5 Verify bug condition exploration test now passes
    - **Property 1: Expected Behavior** - Automatic PPE Violation Alerts After Fix
    - **IMPORTANT**: Re-run the SAME test from task 9 - do NOT write a new test
    - The test from task 9 encodes the expected behavior
    - When this test passes, it confirms the expected behavior is satisfied
    - Run bug condition exploration test from step 9 on FIXED code
    - Verify: Camera detects violation → both `ppe_events` AND `worker_alerts` created
    - Verify: Worker receives notification within 1 second
    - Verify: Alert message properly formatted: "⚠️ PPE Violation Detected: Missing [item]..."
    - Verify: Rate limiting prevents spam (max 1 alert per 5min per violation type)
    - **EXPECTED OUTCOME**: Test PASSES (confirms bug is fixed)
    - _Requirements: 2.3.1, 2.3.2, 2.3.3, 2.3.4, 2.3.5_

  - [ ] 11.6 Verify preservation tests still pass
    - **Property 2: Preservation** - Compliant Workers and Manual Alerts Still Work
    - **IMPORTANT**: Re-run the SAME tests from task 10 - do NOT write new tests
    - Run preservation property tests from step 10 on FIXED code
    - Verify: Compliant detections create only `ppe_events`, no unnecessary alerts
    - Verify: Manual admin alerts continue to work with custom messages
    - Verify: All alert types ("info", "warning", "danger") function correctly
    - **EXPECTED OUTCOME**: Tests PASS (confirms no regressions)

- [ ] 12. Write bug condition exploration test for HazMon card layout issues
  - **Property 1: Bug Condition** - Card Overflow and Text Truncation on Small Screens
  - **CRITICAL**: This test MUST FAIL on unfixed code - failure confirms the bug exists
  - **DO NOT attempt to fix the test or the code when it fails**
  - **NOTE**: This test encodes the expected behavior - it will validate the fix when it passes after implementation
  - **GOAL**: Surface counterexamples that demonstrate layout issues exist
  - **Test Approach**: Visual regression testing on multiple viewport sizes
  - Test that 3D card animation causes overflow outside modal bounds on mobile (from Bug Condition: `transform_3d = TRUE AND overflow_clipping = FALSE`)
  - Test that long weakness text truncates awkwardly on <375px viewports
  - Test that canvas bounding boxes may be slightly misaligned on high DPR displays
  - Test implementation:
    1. Open HazMon card on viewport 360px width
    2. Trigger 3D flip animation
    3. Inspect with browser devtools for overflow
    4. Test card with long weakness text (>50 chars)
    5. Check text truncation and ellipsis visibility
    6. Test device camera on iPhone (3x DPR)
    7. Verify bounding box alignment with video objects
  - Run test on UNFIXED code in `frontend/src/components/HazmonCardReveal.tsx` and `DeviceCameraStream.tsx`
  - **EXPECTED OUTCOME**: Test FAILS - card edges leak, text truncates mid-word, boxes slightly misaligned (this is correct - it proves the bug exists)
  - Document counterexamples found:
    - "3D card animation on 360px viewport → card edge visible 5px outside modal container"
    - "Weakness text 'Certified explosive-rated storage' → truncates to 'Certified explosive-rated stor...' with barely visible ellipsis"
    - "Bounding box on iPhone 13 Pro (3x DPR) → offset by 2-3px from actual helmet position"
  - Mark task complete when test is written, run, and failure is documented
  - _Requirements: 1.4.1, 1.4.2, 1.4.3_

- [ ] 13. Write preservation property tests for HazMon card layout (BEFORE implementing fix)
  - **Property 2: Preservation** - Desktop Display and Normal Text Continue Working
  - **IMPORTANT**: Follow observation-first methodology
  - Observe: Card on 1920px viewport → renders with 3D animation perfectly on unfixed code
  - Observe: Short weakness names (e.g., "Oxidizers") → display without truncation on unfixed code
  - Observe: Camera overlay on standard DPR displays → bounding boxes align accurately on unfixed code
  - Write property-based test: for all viewports ≥768px, card SHALL render exactly as current design
  - Write test: 3D animations SHALL work identically on desktop
  - Write test: Text content <30 chars SHALL display without truncation
  - Verify tests pass on UNFIXED code
  - **EXPECTED OUTCOME**: Tests PASS (confirms baseline behavior to preserve)
  - Mark task complete when tests are written, run, and passing on unfixed code
  - _Requirements: 3.1.5_

- [ ] 14. Fix HazMon card layout issues

  - [ ] 14.1 Add overflow-hidden to modal container
    - File: `frontend/src/components/HazmonCardReveal.tsx`
    - Update motion.div className (line ~73):
      ```typescript
      // BEFORE: className="relative w-[92vw] max-w-[380px] max-h-[90vh] mx-auto flex flex-col"
      // AFTER: className="relative w-[92vw] max-w-[380px] max-h-[90vh] mx-auto flex flex-col overflow-hidden"
      ```
    - Move `perspective` style to this container:
      ```typescript
      style={{ perspective: '1000px' }}
      ```
    - Verify inner card container (line ~87) already has `overflow-hidden` class
    - _Bug_Condition: 3D transform without overflow clipping_
    - _Expected_Behavior: Card fully contained within modal bounds on all screen sizes_
    - _Requirements: 2.4.1_

  - [ ] 14.2 Improve text truncation for small screens
    - File: `frontend/src/components/HazmonCardReveal.tsx`
    - Locate FooterStat section (lines ~248-275) for "Reacts with" text
    - Update container div:
      ```typescript
      <div className="px-1 py-2 min-w-0">  {/* Add min-w-0 for flex truncation */}
      ```
    - Update text span with max-width and title tooltip:
      ```typescript
      <span 
        className="text-[10px] font-medium truncate w-full px-1 max-w-[80px]"
        title={weakness.name}  {/* Add tooltip for full text on hover */}
      >
        {weakness.name}
      </span>
      ```
    - _Bug_Condition: Long text content on viewport <375px_
    - _Expected_Behavior: Text truncates with visible ellipsis, full text available on hover_
    - _Requirements: 2.4.2_

  - [ ] 14.3 Fix canvas DPR calculation in DeviceCameraStream
    - File: `frontend/src/components/DeviceCameraStream.tsx`
    - In `drawSmoothedOverlay()` function (lines ~250-255), update canvas sizing:
      ```typescript
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const canvasWidth = Math.round(container.width * dpr);
      const canvasHeight = Math.round(container.height * dpr);
      
      // Only update if changed (avoid unnecessary re-allocation)
      if (canvas.width !== canvasWidth || canvas.height !== canvasHeight) {
        canvas.width = canvasWidth;
        canvas.height = canvasHeight;
      }
      ```
    - Verify coordinate transform logic (lines ~260-270) is correct - no changes needed
    - _Bug_Condition: Canvas DPR mismatch on high-resolution displays_
    - _Expected_Behavior: Bounding boxes accurately aligned on all DPR levels_
    - _Preservation: Desktop camera overlay continues working correctly_
    - _Requirements: 2.4.3, 2.4.4, 3.1.5_

  - [ ] 14.4 Apply same canvas DPR fix to CameraPPEOverlay
    - File: `frontend/src/components/CameraPPEOverlay.tsx`
    - Apply identical canvas sizing optimization from task 14.3
    - _Requirements: 2.4.3_

  - [ ] 14.5 Verify bug condition exploration test now passes
    - **Property 1: Expected Behavior** - Contained Responsive Layout After Fix
    - **IMPORTANT**: Re-run the SAME test from task 12 - do NOT write a new test
    - The test from task 12 encodes the expected behavior
    - When this test passes, it confirms the expected behavior is satisfied
    - Run bug condition exploration test from step 12 on FIXED code
    - Verify: 3D card animation fully contained within modal on 360px viewport
    - Verify: Long weakness text truncates with visible ellipsis and hover tooltip
    - Verify: Bounding boxes pixel-perfect aligned on high DPR displays
    - **EXPECTED OUTCOME**: Test PASSES (confirms bug is fixed)
    - _Requirements: 2.4.1, 2.4.2, 2.4.3, 2.4.4_

  - [ ] 14.6 Verify preservation tests still pass
    - **Property 2: Preservation** - Desktop Display Unchanged
    - **IMPORTANT**: Re-run the SAME tests from task 13 - do NOT write new tests
    - Run preservation property tests from step 13 on FIXED code
    - Verify: Desktop (1920px) card renders exactly as before
    - Verify: 3D animations work identically
    - Verify: Short text displays without truncation
    - **EXPECTED OUTCOME**: Tests PASS (confirms no regressions)

- [ ] 15. Checkpoint - Ensure all tests pass
  - Run all bug condition exploration tests (tasks 1, 4, 9, 12) - all should now PASS
  - Run all preservation tests (tasks 2, 5, 10, 13) - all should still PASS
  - Verify no regressions introduced:
    - Camera streams work smoothly for both IP cameras and device cameras
    - Admin dashboard real-time updates function correctly
    - Manual alerts from admin continue to work
    - Worker dashboard receives all notifications
    - HazMon card display works on all screen sizes
  - Test performance under Railway's shared CPU:
    - Bounding box animation runs at 60fps without lag
    - Session cleanup task runs in background without impacting detection
    - Alert rate limiting prevents database overload
  - Document any issues found and resolve before marking complete
  - Ensure all tests pass before proceeding to deployment

---

## Summary

This implementation plan follows the bugfix requirements-first workflow with exploratory testing BEFORE fixes:

**Phase 1: Bug Exploration** (Tasks 1, 4, 9, 12)
- Write tests that encode expected behavior
- Run on unfixed code - MUST FAIL
- Document counterexamples proving bugs exist

**Phase 2: Preservation Testing** (Tasks 2, 5, 10, 13)
- Write tests for non-buggy behavior
- Run on unfixed code - MUST PASS
- Document baseline to preserve

**Phase 3: Implementation** (Tasks 3, 7-8, 11, 14)
- Apply fixes based on understanding from exploration
- Reference Bug_Condition and Expected_Behavior from design
- Include Preservation requirements

**Phase 4: Validation** (Tasks 3.3-3.4, 8.3-8.4, 11.5-11.6, 14.5-14.6)
- Re-run exploration tests - MUST NOW PASS
- Re-run preservation tests - MUST STILL PASS
- Confirm fixes work and no regressions

**Phase 5: Checkpoint** (Task 15)
- Verify all tests pass
- Check for regressions
- Validate performance

All fixes maintain Railway's performance constraints while improving visual smoothness, data accuracy, alert reliability, and UI consistency.
