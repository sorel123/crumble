import Foundation
import Capacitor
import CoreHaptics

// The game's haptics, each moment with its own strength and sharpness. Called from js/native.js as Capacitor.Plugins.Feel.
// The stock taps (light, medium, heavy) and the fixed system vibration cannot be told apart well enough: here a whole
// pattern is handed over at once and Core Haptics plays it on its own clock, so the pulses of a line clear are evenly
// spaced however busy the page is. If the phone has no Taptic Engine, `available` says so and JS keeps the stock taps.
//
// play({events: [{t, i, s, d, f}]}):
//   t  ms from the pattern's start
//   i  intensity 0...1 (how strong)
//   s  sharpness 0...1 (0 a dull thud, 1 a crisp click)
//   d  ms long; 0 or missing is a single tap, more is a rumble
//   f  true: the rumble fades out over its length
// A new pattern replaces one still playing. stop() ends the one playing.
@objc(FeelPlugin)
public class FeelPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "FeelPlugin"
    public let jsName = "Feel"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "available", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "play", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise)
    ]

    private let queue = DispatchQueue(label: "win.crumble.feel")
    private var engine: CHHapticEngine?
    private var player: CHHapticPatternPlayer?

    private var supported: Bool { CHHapticEngine.capabilitiesForHardware().supportsHaptics }

    @objc func available(_ call: CAPPluginCall) {
        call.resolve(["value": supported])
    }

    // The engine is made on first use and started before every pattern: starting one that runs costs nothing, and one
    // that the system stopped (the app went to the background, a call came in, it sat idle) comes back by itself.
    private func readyEngine() throws -> CHHapticEngine {
        if let e = engine { try e.start(); return e }
        let e = try CHHapticEngine()
        e.playsHapticsOnly = true            // never touches the game's sound
        e.isAutoShutdownEnabled = true       // rests when nothing plays
        e.resetHandler = { [weak self] in    // the haptics server restarted: the old player is gone
            self?.queue.async { self?.player = nil }
        }
        try e.start()
        engine = e
        return e
    }

    private func num(_ v: Any?) -> Double {
        if let d = v as? Double { return d }
        if let i = v as? Int { return Double(i) }
        if let n = v as? NSNumber { return n.doubleValue }
        return 0
    }
    private func unit(_ v: Double) -> Float { Float(min(1, max(0, v))) }

    @objc func play(_ call: CAPPluginCall) {
        guard supported else { call.reject("no haptics on this device"); return }
        let list = call.getArray("events", JSObject.self) ?? []
        if list.isEmpty { call.resolve(); return }
        queue.async {
            do {
                var events: [CHHapticEvent] = []
                var curves: [CHHapticParameterCurve] = []
                for e in list {
                    let at = max(0, self.num(e["t"])) / 1000
                    let len = max(0, self.num(e["d"])) / 1000
                    let params = [
                        CHHapticEventParameter(parameterID: .hapticIntensity, value: self.unit(self.num(e["i"]))),
                        CHHapticEventParameter(parameterID: .hapticSharpness, value: self.unit(self.num(e["s"])))
                    ]
                    if len > 0 {
                        events.append(CHHapticEvent(eventType: .hapticContinuous, parameters: params, relativeTime: at, duration: len))
                        if (e["f"] as? Bool) == true {
                            curves.append(CHHapticParameterCurve(parameterID: .hapticIntensityControl, controlPoints: [
                                CHHapticParameterCurve.ControlPoint(relativeTime: 0, value: 1),
                                CHHapticParameterCurve.ControlPoint(relativeTime: len * 0.35, value: 0.8),
                                CHHapticParameterCurve.ControlPoint(relativeTime: len, value: 0.1)
                            ], relativeTime: at))
                        }
                    } else {
                        events.append(CHHapticEvent(eventType: .hapticTransient, parameters: params, relativeTime: at))
                    }
                }
                let engine = try self.readyEngine()
                try? self.player?.stop(atTime: CHHapticTimeImmediate)
                let pattern = try CHHapticPattern(events: events, parameterCurves: curves)
                let p = try engine.makePlayer(with: pattern)
                try p.start(atTime: CHHapticTimeImmediate)
                self.player = p
                call.resolve()
            } catch {
                self.engine = nil            // start over on the next pattern
                self.player = nil
                call.reject("haptics failed: \(error.localizedDescription)")
            }
        }
    }

    @objc func stop(_ call: CAPPluginCall) {
        queue.async {
            try? self.player?.stop(atTime: CHHapticTimeImmediate)
            self.player = nil
            call.resolve()
        }
    }
}
