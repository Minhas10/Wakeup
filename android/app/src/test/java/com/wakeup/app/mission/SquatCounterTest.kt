package com.wakeup.app.mission

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class SquatCounterTest {
    private val squats = SquatCounter()
    private var time = 10_000L

    /** [bend] is 1 for standing and 0 for hips as low as the knees. */
    private fun body(bend: Float) = Body(shoulder = 300f - 100f * bend - 120f, hip = 300f - 100f * bend, knee = 300f, ankle = 400f)

    /** The camera gives about 15 pictures per second. */
    private fun hold(millis: Long, body: Body?) = repeat((millis / 66).toInt()) {
        squats.add(body, time)
        time += 66
    }

    private fun move(millis: Long, from: Float, to: Float) {
        val pictures = (millis / 66).toInt()
        for (i in 1..pictures) {
            squats.add(body(from + (to - from) * i / pictures), time)
            time += 66
        }
    }

    private fun squat(depth: Float = 0.2f) {
        move(700, 1f, depth)
        hold(300, body(depth))
        move(700, depth, 1f)
        hold(400, body(1f))
    }

    @Test fun everySquatCountsOnce() {
        hold(500, body(1f))
        repeat(5) { squat() }
        assertEquals(5, squats.count)
        assertEquals(SquatState.STANDING, squats.state)
    }

    @Test fun aSmallBendIsNotASquat() {
        hold(500, body(1f))
        repeat(5) { squat(depth = 0.7f) }
        assertEquals(0, squats.count)
    }

    @Test fun shakingAtTheLowestPointCountsOnce() {
        hold(500, body(1f))
        move(700, 1f, 0.3f)
        repeat(4) { move(200, 0.3f, 0.7f); move(200, 0.7f, 0.3f) }
        move(700, 0.3f, 1f)
        hold(400, body(1f))
        assertEquals(1, squats.count)
    }

    @Test fun wrongPicturesDoNotCount() {
        hold(500, body(1f))
        repeat(10) { hold(66, body(0.1f)); hold(500, body(1f)) }
        assertEquals(0, squats.count)
    }

    @Test fun sittingFirstIsNotASquat() {
        hold(1000, body(0.2f))
        assertEquals(SquatState.DOWN, squats.state)
        move(700, 0.2f, 1f)
        hold(400, body(1f))
        assertEquals(0, squats.count)
        squat()
        assertEquals(1, squats.count)
    }

    @Test fun leavingThePictureStartsTheSquatAgain() {
        hold(500, body(1f))
        move(700, 1f, 0.2f)
        hold(300, body(0.2f))
        hold(2000, null)
        assertEquals(SquatState.HIDDEN, squats.state)
        hold(500, body(1f))
        assertEquals(0, squats.count)
    }

    @Test fun oneLostPictureChangesNothing() {
        hold(500, body(1f))
        move(700, 1f, 0.2f)
        hold(200, body(0.2f))
        hold(400, null)
        hold(200, body(0.2f))
        move(700, 0.2f, 1f)
        hold(400, body(1f))
        assertEquals(1, squats.count)
    }

    @Test fun aLyingBodyIsNotSeen() {
        assertTrue(!squats.add(Body(shoulder = 300f, hip = 305f, knee = 300f, ankle = 310f), time))
        hold(1000, Body(shoulder = 300f, hip = 305f, knee = 300f, ankle = 320f))
        assertEquals(SquatState.HIDDEN, squats.state)
    }
}
