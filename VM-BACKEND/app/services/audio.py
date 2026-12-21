import io
import wave


def wav_duration_seconds(data: bytes) -> float:
    """Measure real WAV length. Falls back to the byte count if the header's size field is bogus."""
    with wave.open(io.BytesIO(data), "rb") as w:
        rate, channels, width, frames = w.getframerate(), w.getnchannels(), w.getsampwidth(), w.getnframes()
    data_start = data.find(b"data")
    payload = len(data) - (data_start + 8) if data_start >= 0 else len(data) - 44
    from_bytes = payload / (rate * channels * width)
    from_header = frames / rate
    # Streaming encoders sometimes write 0 or 0xFFFFFFFF as the size; trust the bytes then.
    if from_header <= 0 or from_header > from_bytes * 1.05:
        return round(from_bytes, 3)
    return round(from_header, 3)



def concat_wavs(parts: list[bytes]) -> bytes:
    """Join same-format PCM WAVs into one continuous WAV (scenes back to back)."""
    out = io.BytesIO()
    params = None
    with wave.open(out, "wb") as dst:
        for data in parts:
            with wave.open(io.BytesIO(data), "rb") as src:
                p = (src.getnchannels(), src.getsampwidth(), src.getframerate())
                if params is None:
                    params = p
                    dst.setnchannels(p[0]); dst.setsampwidth(p[1]); dst.setframerate(p[2])
                elif p != params:
                    raise ValueError(f"Scene audio formats differ: {p} vs {params}")
                dst.writeframes(src.readframes(src.getnframes()))
    return out.getvalue()


def full_audio_key(job_id) -> str:
    return f"jobs/{job_id}/full.wav"


def build_full_audio(storage, job) -> str:
    """One continuous narration file for the whole video, so the player never switches audio."""
    key = full_audio_key(job.id)
    parts = [storage.read(sc.audio_key) for sc in sorted(job.scenes, key=lambda x: x.index)]
    return storage.save(key, concat_wavs(parts))
