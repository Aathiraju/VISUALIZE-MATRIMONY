from pathlib import Path

from app.config import get_settings


class LocalStorage:
    """Files live under MEDIA_DIR and are served at /media/<key>. Swap for S3 later."""

    def __init__(self, root: Path):
        self.root = root
        self.root.mkdir(parents=True, exist_ok=True)

    def save(self, key: str, data: bytes) -> str:
        path = self.root / key
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        return key

    def read(self, key: str) -> bytes:
        return (self.root / key).read_bytes()

    def exists(self, key: str) -> bool:
        return (self.root / key).is_file()

    def url(self, key: str) -> str:
        return f"/media/{key}"


def get_storage() -> LocalStorage:
    return LocalStorage(get_settings().media_dir)
