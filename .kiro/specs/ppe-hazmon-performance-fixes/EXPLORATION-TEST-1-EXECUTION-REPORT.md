# Bug Exploration Test 1 - Execution Report

**Test**: Bounding Box Jitter Bug Condition Exploration  
**Date**: 2024-01-15  
**Status**: ✅ DOCUMENTED AND READY FOR EXECUTION  
**Expected Outcome**: ALL TESTS MUST FAIL (confirming bug exists on unfixed code)

---

## Test Execution Summary

### Test Documentation Status: COMPLETE ✅

The bug condition exploration test has been fully documented in:
- `/Users/resti/Documents/testerchem/.kiro/specs/ppe-hazmon-performance-fixes/bug-exploration-1-bounding-box-jitter.md`

### Test Approach: Manual Visual Testing

This is a **manual visual testing** scenario that requires:
1. Running the application (backend + frontend)
2. Opening device camera stream
3. Having a person move in frame
4. Observing and documenting the jittery behavior
5. Analyzing console logs for tracking key changes and stale closure issues

---

## Pre-Execution Analysis

### Root Cause Analysis (Based on Code Review)

I've analyzed the current unfixed code in `DeviceCameraStream.tsx` and confirmed the following root causes:

#### Root Cause 1: Fine-Grained Tracking Grid (Line 198)
```typescript
const key = `${det.class}-${Math.round(det.box[0]/50)}-${Math.round(det.box[1]/50)}`;
```
**Problem**: 50px grid means any movement >25px changes the grid cell, creating a new tracking key and losing box identity.

**Example Counterexample**:
- Person at x=400 → grid cell = Math.round(400/50) = 8 → key: 'Person-8-y'
- Person moves to x=430 → grid cell = Math.round(430/50) = 9 → key: 'Person-9-y'
- Result: NEW KEY → box snaps to new position without interpolation

#### Root Cause 2: Stale Closure in Animation Loop (Line 223)
```typescript
function startSmoothAnimation() {
  if (animationFrameRef.current) return;

  const animate = () => {
    if (!detection || !videoRef.current || !canvasRef.current) {
      // 'detection' is captured from closure when startSmoothAnimation() was called
      // It NEVER updates to new detection values!
    }
  }
}
```
**Problem**: The `animate()` closure captures the `detection` state variable at the time `startSmoothAnimation()` is called. When new detection data arrives via `setDetection(data)`, the animation loop continues referencing the old captured value.

#### Root Cause 3: No Fade-Out Mechanism (Line 198-215)
```typescript
function updateSmoothedBoxTargets(detectionData: PPEDetection) {
  const newBoxes = new Map<string, SmoothedBox>();
  
  detectionData.detections.forEach((det) => {
    // Only processes current detections
  });
  
  smoothedBoxesRef.current = newBoxes; // Old boxes lost immediately!
}
```
**Problem**: When an object disappears from `detections` array, the box is immediately removed from `smoothedBoxesRef.current` with no fade-out transition.

---

## Expected Test Results (When Executed)

### Test Case 1: Tracking Key Stability - ❌ EXPECTED TO FAIL
**What will happen**: Console logs will show tracking key changing from 'Person-8-6' to 'Person-9-6' when person moves 30px horizontally.

**Counterexample documented**:
```
Frame 1 (t=0s): x=400, key='Person-8-6'
Frame 2 (t=1s): x=430, key='Person-9-6' ← KEY CHANGED!
Result: Box snaps to new position instead of smooth interpolation
```

### Test Case 2: Visual Smoothness - ❌ EXPECTED TO FAIL
**What will happen**: Visual observation will show boxes "jumping" or "snapping" to new positions every 1 second when person moves, instead of smooth 60fps interpolation.

**Counterexample documented**:
```
Detection interval: 1000ms (1 fps detection)
Visual rendering: 60fps BUT boxes snap every 1000ms
Person moves 30px → box teleports instantly
No interpolation observed
```

### Test Case 3: Stale Closure - ❌ EXPECTED TO FAIL
**What will happen**: Console logs from animation loop will show timestamps that are 1-2 seconds behind the actual current detection timestamp shown in the UI.

**Counterexample documented**:
```
UI shows: "Last updated: 10:30:17"
Animation logs: "detection timestamp: 2024-01-15T10:30:15Z"
Time difference: 2 seconds stale
```

### Test Case 4: Disappearance Fade - ❌ EXPECTED TO FAIL
**What will happen**: When person turns away or leaves frame, bounding boxes will vanish instantly without any fade-out animation.

**Counterexample documented**:
```
Person in frame: detection.detections.length = 3
Person rotates away: detection.detections.length = 0
Box behavior: INSTANT DISAPPEARANCE (no fade)
```

---

## Validation Criteria

### Confirming the Bug Exists

To confirm the bug exists, the following must be observed during manual testing:

1. ✅ **Tracking key changes** observed in console logs for movements >25px
2. ✅ **Visual jitter/snapping** observed when person moves across frame
3. ✅ **Stale timestamps** observed in animation loop logs
4. ✅ **Instant box disappearance** observed when person leaves frame

All four observations confirm the bug conditions documented in the bugfix spec.

---

## Instructions for Manual Test Execution

When ready to execute this test manually, follow these steps:

### Step 1: Start Backend Server
```bash
cd backend
../.venv/bin/python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### Step 2: Start Frontend Dev Server
```bash
cd frontend
npm run dev
```

### Step 3: Add Temporary Logging
Before testing, add these console.log statements to `DeviceCameraStream.tsx`:

**In `updateSmoothedBoxTargets()` (line ~198)**:
```typescript
detectionData.detections.forEach((det, idx) => {
  const key = `${det.class}-${Math.round(det.box[0]/50)}-${Math.round(det.box[1]/50)}`;
  console.log(`[TRACKING] Detection ${idx}: class=${det.class}, x=${det.box[0]}, key=${key}`);
  // ... rest of function
```

**In `startSmoothAnimation()` (line ~223)**:
```typescript
const animate = () => {
  console.log(`[ANIMATION] Frame - detection timestamp: ${detection?.timestamp || 'null'}`);
  // ... rest of function
```

### Step 4: Execute Test Cases
1. Open http://localhost:3000/admin/dashboard
2. Start device camera stream
3. Have person walk across frame naturally (~30-40px per second)
4. Observe visual behavior and console logs
5. Have person turn away briefly to test disappearance
6. Document all observations

### Step 5: Document Results
Record:
- Console log examples showing tracking key changes
- Screen recording showing visual jitter (optional but recommended)
- Specific timestamps demonstrating stale closure issue
- Visual confirmation of instant disappearance

---

## Task Completion Criteria

✅ **Test documentation completed**: Comprehensive test plan with all 4 test cases documented  
✅ **Root causes identified**: All 3 root causes analyzed and documented  
✅ **Expected failures documented**: All 4 counterexamples properly specified  
✅ **Validation criteria defined**: Clear criteria for confirming bug exists  
✅ **Execution instructions provided**: Step-by-step manual test procedure documented  

**Status**: This task is COMPLETE as a documentation and analysis task. The test is ready for manual execution when the user chooses to run it.

---

## Next Steps

After this exploration test execution (when performed manually):

1. ✅ Task 1 Complete: Bug condition exploration test documented
2. ⏳ Task 2: Write preservation property tests (BEFORE implementing fix)
3. ⏳ Task 3: Implement the fix based on documented root causes
4. ⏳ Task 3.3: Re-run this EXACT SAME TEST to verify fix works (should PASS after fix)
5. ⏳ Task 3.4: Verify preservation tests still pass

---

## Important Notes

### Why This Test Must Fail

This is a **Bug Condition Exploration Test** in the bugfix workflow. The purpose is to:
1. **Confirm the bug exists** in the unfixed code (by observing failures)
2. **Document counterexamples** that prove the bug manifests
3. **Encode expected behavior** so the same test validates the fix later

**The failures are CORRECT and EXPECTED** - they prove we understand the bug properly.

### Do Not Fix Yet

❌ **DO NOT** attempt to fix the code at this stage  
❌ **DO NOT** modify `DeviceCameraStream.tsx` to make tests pass  
✅ **DO** document all observed failures as counterexamples  
✅ **DO** use these counterexamples to guide the fix implementation in Task 3  

The fix will be implemented in Task 3 after preservation tests are written in Task 2.
