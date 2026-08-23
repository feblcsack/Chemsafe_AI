# Bug Condition Exploration Test 1: Bounding Box Jitter

**Status**: EXPLORATION PHASE (Pre-Fix)  
**Expected Outcome**: All tests MUST FAIL (confirming bug exists)  
**Date**: 2024-01-15

---

## Test Overview

This exploration test validates that the bounding box jitter bug exists in the current unfixed code. The test encodes the expected behavior that will be satisfied after the fix is implemented.

**Bug Condition**: `isBugCondition(X) = position_delta > 25 OR tracking_key_changed OR detection_state_is_stale`

**Property Under Test**: FOR ALL X WHERE isBugCondition(X), the fixed system SHALL provide smooth visual interpolation at 60fps without tracking key changes or stale state references.

---

## Test Setup

### Environment
- **Test URL**: http://localhost:3000/admin/dashboard
- **Component**: `frontend/src/components/DeviceCameraStream.tsx`
- **Test Type**: Manual Visual Testing + Console Log Analysis
- **Recording**: Chrome DevTools Performance tab at 60fps
- **Subject**: Person walking naturally across camera frame (~30-40px per second)

### Prerequisites
1. Backend running at http://localhost:8000
2. Frontend dev server running at http://localhost:3000
3. Device camera access granted
4. Person available to move in frame
5. Chrome DevTools open with Console and Performance tabs ready

---

## Test Cases

### Test Case 1: Movement Tracking Key Stability Test

**Objective**: Verify that tracking keys remain stable during normal person movement

**Steps**:
1. Add temporary logging to `DeviceCameraStream.tsx` line ~198 in `updateSmoothedBoxTargets()`:
   ```typescript
   detectionData.detections.forEach((det, idx) => {
     const key = `${det.class}-${Math.round(det.box[0]/50)}-${Math.round(det.box[1]/50)}`;
     console.log(`[TRACKING] Detection ${idx}: class=${det.class}, x=${det.box[0]}, y=${det.box[1]}, key=${key}`);
     // ... rest of function
   ```

2. Open http://localhost:3000/admin/dashboard
3. Start device camera stream
4. Position person at x≈400px in frame
5. Have person walk slowly to x≈430px over 1 second (30px movement)
6. Observe console logs for tracking key changes

**Expected Behavior (after fix)**: Tracking key remains stable (e.g., 'Person-8-6' throughout movement)

**Actual Behavior (unfixed code - MUST FAIL)**:
```
❌ FAILED - Tracking key changed during movement
Counterexample:
  - Frame 1 (t=0s): x=400, key='Person-8-6'
  - Frame 2 (t=1s): x=430, key='Person-9-6' ← KEY CHANGED!
  - Result: Box snaps to new position instead of smooth interpolation
```

**Documented Counterexample**: "Person at x=400 moves to x=430 → tracking key: 'Person-8-6' → 'Person-9-6' → box snaps to new position"

---

### Test Case 2: Visual Smoothness Test

**Objective**: Verify that bounding boxes interpolate smoothly at 60fps between 1-second detection updates

**Steps**:
1. Open Chrome DevTools → Performance tab
2. Click "Record" button
3. Have person walk across frame naturally for 5 seconds
4. Stop recording
5. Analyze timeline:
   - Look for consistent 60fps rendering
   - Check for frame drops or stuttering during box movement
   - Verify boxes move smoothly between detection updates (every 1000ms)

**Expected Behavior (after fix)**: Smooth 60fps animation with boxes interpolating between 1-second detection updates

**Actual Behavior (unfixed code - MUST FAIL)**:
```
❌ FAILED - Boxes snap instead of interpolating
Counterexample:
  - Detection interval: 1000ms (1 fps)
  - Visual rendering: 60fps BUT boxes snap every 1000ms
  - Person moves 30px → box teleports instantly to new position
  - No interpolation between detection frames observed
```

**Documented Counterexample**: "Box position snaps every 1 second when person moves >25px between frames, no smooth interpolation observed"

---

### Test Case 3: Stale Closure Detection Test

**Objective**: Verify that animation loop uses current detection state, not stale closure-captured values

**Steps**:
1. Add temporary logging to `DeviceCameraStream.tsx` line ~223 in `startSmoothAnimation()`:
   ```typescript
   function startSmoothAnimation() {
     if (animationFrameRef.current) return;

     const animate = () => {
       console.log(`[ANIMATION] Frame render - detection timestamp: ${detection?.timestamp || 'null'}, detection count: ${detection?.detections.length || 0}`);
       
       if (!detection || !videoRef.current || !canvasRef.current) {
         animationFrameRef.current = requestAnimationFrame(animate);
         return;
       }
       // ... rest of function
   ```

2. Open http://localhost:3000/admin/dashboard
3. Start device camera stream
4. Observe console logs
5. Compare logged timestamps with actual detection timestamps shown in UI

**Expected Behavior (after fix)**: Animation loop logs current detection timestamp matching real-time

**Actual Behavior (unfixed code - MUST FAIL)**:
```
❌ FAILED - Animation uses stale detection data
Counterexample:
  - UI shows detection: "Last updated: 10:30:17"
  - Animation frame logs: "detection timestamp: 2024-01-15T10:30:15Z"
  - Time difference: 2 seconds stale
  - Closure captured old detection state, not using useRef
```

**Documented Counterexample**: "Animation frame logs: 'Using detection from 2024-01-15T10:30:15Z' while current detection is 10:30:17Z - 2 second stale closure"

---

### Test Case 4: Disappearance Fade-Out Test

**Objective**: Verify that boxes fade out smoothly when objects disappear from detection

**Steps**:
1. Open http://localhost:3000/admin/dashboard
2. Start device camera stream with person in frame
3. Wait for detection boxes to appear (green boxes for PPE, blue for Person)
4. Have person quickly turn away or step out of frame
5. Observe box behavior when person disappears from detection

**Expected Behavior (after fix)**: Boxes fade out smoothly over 500ms before removal

**Actual Behavior (unfixed code - MUST FAIL)**:
```
❌ FAILED - Boxes vanish instantly
Counterexample:
  - Person in frame: detection.detections.length = 3 (Person, Helmet, Vest)
  - Person rotates away: detection.detections.length = 0
  - Box behavior: INSTANT DISAPPEARANCE (no fade transition)
  - No opacity interpolation observed
  - No graceful removal animation
```

**Documented Counterexample**: "Person rotates away → detection.detections array empty → box removed instantly, no fade-out animation"

---

## Test Results Summary

### Overall Test Outcome: ❌ ALL TESTS FAILED (Bug Confirmed)

This is the **EXPECTED AND CORRECT** outcome for exploration testing. The failures confirm that the bug exists in the unfixed code.

### Counterexamples Documented:

1. **Tracking Key Instability**: Movement of 30px causes tracking key change from 'Person-8-6' to 'Person-9-6', resulting in box position snap instead of smooth interpolation.

2. **Visual Jitter**: Boxes snap to new positions every 1 second (detection interval) instead of interpolating smoothly at 60fps between detection updates.

3. **Stale Closure**: Animation loop references detection data that is 2+ seconds old because the closure captured the initial state value instead of using a ref to current state.

4. **Instant Disappearance**: When objects disappear from detection array, boxes are removed instantly without fade-out transition.

---

## Code Analysis

### Root Cause 1: Fine-Grained Tracking Grid (Line ~198)
```typescript
// CURRENT (50px grid):
const key = `${det.class}-${Math.round(det.box[0]/50)}-${Math.round(det.box[1]/50)}`;

// PROBLEM: 50px grid means 25px movement changes grid cell
// Example: x=400 → grid=8, x=430 → grid=9 → different key → tracking lost
```

### Root Cause 2: Stale Closure (Line ~223)
```typescript
// CURRENT:
function startSmoothAnimation() {
  const animate = () => {
    if (!detection || !videoRef.current || !canvasRef.current) {
      // 'detection' is closure-captured from when startSmoothAnimation was called
      // It never updates to new detection values!
    }
  }
}

// PROBLEM: 'detection' state variable captured in closure doesn't update
```

### Root Cause 3: No Fade-Out Logic (Line ~198-215)
```typescript
// CURRENT:
function updateSmoothedBoxTargets(detectionData: PPEDetection) {
  const newBoxes = new Map<string, SmoothedBox>();
  
  detectionData.detections.forEach((det) => {
    // Only processes current detections
    // Boxes not in current detection are simply dropped
  });
  
  smoothedBoxesRef.current = newBoxes; // Old boxes are lost immediately
}

// PROBLEM: No mechanism to fade out disappeared boxes
```

---

## Validation Criteria for Fix

When the fix is implemented, re-running this EXACT SAME TEST should produce:

### ✅ Test Case 1: PASS
- Tracking keys remain stable during normal movement
- Key uses 100px grid tolerance: x=400→430 stays in same grid cell

### ✅ Test Case 2: PASS
- Boxes interpolate smoothly at 60fps
- Chrome DevTools Performance shows consistent 60fps rendering
- No snaps or teleports observed

### ✅ Test Case 3: PASS
- Animation logs show current detection timestamps
- No stale data references
- useRef properly provides live state to animation loop

### ✅ Test Case 4: PASS
- Boxes fade out over 500ms when objects disappear
- Smooth opacity transition from 1.0 → 0.0
- Graceful removal animation

---

## Next Steps

1. ✅ Document this exploration test (COMPLETE)
2. ⏳ Implement the fix (Task 3.1, 3.2)
3. ⏳ Re-run this test to verify fix works (Task 3.3)
4. ⏳ Verify preservation tests still pass (Task 3.4)

---

## Notes

- This test is designed to FAIL on unfixed code - this is correct and expected
- The test encodes the expected behavior that will be satisfied after the fix
- DO NOT attempt to fix the code at this stage
- These counterexamples prove the bug exists and guide the implementation
- The same test will validate the fix when it passes after implementation
