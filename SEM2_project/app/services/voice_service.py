class VoiceService:
    @staticmethod
    def speech_to_text(audio_bytes: bytes, language: str) -> str:
        # Placeholder adapter for future integration with Whisper/Vosk.
        # Current API path accepts text commands directly.
        raise NotImplementedError("Speech-to-text adapter will be plugged in phase-2.")
