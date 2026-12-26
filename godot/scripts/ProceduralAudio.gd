class_name ProceduralAudio
extends Node

# Synthesizes PCM WAV audio natively inside Godot (zero external audio files needed).

var engine_player: AudioStreamPlayer
var horn_player: AudioStreamPlayer
var chime_player: AudioStreamPlayer

func _ready() -> void:
	engine_player = AudioStreamPlayer.new()
	engine_player.stream = _make_engine_loop()
	engine_player.volume_db = -24.0
	add_child(engine_player)

	horn_player = AudioStreamPlayer.new()
	horn_player.stream = _make_tone(420.0, 0.28, 0.28)
	horn_player.volume_db = -8.0
	add_child(horn_player)

	chime_player = AudioStreamPlayer.new()
	chime_player.stream = _make_chime()
	chime_player.volume_db = -10.0
	add_child(chime_player)

func update_engine(active: bool, speed_ratio: float) -> void:
	if active:
		if not engine_player.playing:
			engine_player.play()
		engine_player.pitch_scale = lerpf(0.75, 2.05, clampf(speed_ratio, 0.0, 1.0))
		engine_player.volume_db = lerpf(-22.0, -10.0, clampf(speed_ratio, 0.0, 1.0))
	else:
		if engine_player.playing:
			engine_player.stop()

func play_horn(freq: float = 420.0) -> void:
	horn_player.pitch_scale = clampf(freq / 420.0, 0.5, 2.2)
	horn_player.play()

func play_chime() -> void:
	chime_player.play()

func _make_engine_loop() -> AudioStreamWAV:
	var sr: int = 16000
	var count: int = sr
	var data := PackedByteArray()
	data.resize(count * 2)
	for i in range(count):
		var t: float = float(i) / float(sr)
		var sample: float = (sin(t * TAU * 58.0) * 0.55 + sin(t * TAU * 116.0) * 0.25 + sin(t * TAU * 29.0) * 0.2) * 0.45
		var s16: int = int(clampf(sample, -1.0, 1.0) * 32767.0)
		data.encode_s16(i * 2, s16)
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = sr
	wav.stereo = false
	wav.loop_mode = AudioStreamWAV.LOOP_FORWARD
	wav.loop_begin = 0
	wav.loop_end = count
	wav.data = data
	return wav

func _make_tone(freq: float, dur: float, gain: float) -> AudioStreamWAV:
	var sr: int = 16000
	var count: int = int(float(sr) * dur)
	var data := PackedByteArray()
	data.resize(count * 2)
	for i in range(count):
		var t: float = float(i) / float(sr)
		var env: float = minf(1.0, minf(t * 20.0, (dur - t) * 18.0))
		var sample: float = (sin(t * TAU * freq) * 0.7 + sin(t * TAU * freq * 1.25) * 0.3) * gain * env
		data.encode_s16(i * 2, int(clampf(sample, -1.0, 1.0) * 32767.0))
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = sr
	wav.stereo = false
	wav.data = data
	return wav

func _make_chime() -> AudioStreamWAV:
	var sr: int = 16000
	var dur: float = 0.5
	var count: int = int(float(sr) * dur)
	var data := PackedByteArray()
	data.resize(count * 2)
	for i in range(count):
		var t: float = float(i) / float(sr)
		var freq: float = 523.25 if t < 0.16 else (659.25 if t < 0.32 else 783.99)
		var env: float = 1.0 - (t / dur) * 0.75
		var sample: float = sin(t * TAU * freq) * 0.32 * env
		data.encode_s16(i * 2, int(clampf(sample, -1.0, 1.0) * 32767.0))
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = sr
	wav.stereo = false
	wav.data = data
	return wav
