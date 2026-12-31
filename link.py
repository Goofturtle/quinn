"""A private line between the owner's PC and a clean Windows PC on GitHub, over two refs of the public repository.

Everything is sealed with a key both ends agree on afresh for each run (Diffie-Hellman, RFC 3526 group 14), so the
public repository only ever holds noise. No Claude key goes through here: the cloud PC sends one request for a reply,
this PC sends the reply's events back, and before that, if asked, a newer build of the installed app."""
import gzip, hashlib, hmac, json, os, secrets, subprocess, time
from pathlib import Path

P = int("FFFFFFFFFFFFFFFFC90FDAA22168C234C4C6628B80DC1CD129024E088A67CC74020BBEA63B139B22514A08798E3404DDEF9519B3CD3A431B"
        "302B0A6DF25F14374FE1356D6D51C245E485B576625E7EC6F44C42E9A637ED6B0BFF5CB6F406B7EDEE386BFB5A899FA5AE9F24117C4B1FE6"
        "49286651ECE45B3DC2007CB8A163BF0598DA48361C55D39A69163FA8FD24CF5F83655D23DCA3AD961C62F356208552BB9ED529077096966D"
        "670C354E4ABC9804F1746C08CA18217C32905E462E36CE3BE39E772C180E86039B2783A2EC07A28FB5C55DF06F4C52C9DE2BCBF695581718"
        "3995497CEA956AE515D2261898FA051015728E5A8AACAA68FFFFFFFFFFFFFFFF", 16)
NO_WINDOW = 0x08000000 if os.name == "nt" else 0


def _stream(key, nonce, size):
    return b"".join(hashlib.blake2b(nonce + i.to_bytes(8, "big"), key=key).digest() for i in range(size // 64 + 1))[:size]


def seal(key, data: bytes) -> bytes:
    nonce = secrets.token_bytes(16)
    body = (int.from_bytes(data, "big") ^ int.from_bytes(_stream(key, nonce, len(data)), "big")).to_bytes(len(data), "big")
    return nonce + hmac.new(key, nonce + body, hashlib.sha256).digest() + body


def unseal(key, blob: bytes) -> bytes:
    nonce, tag, body = blob[:16], blob[16:48], blob[48:]
    if not hmac.compare_digest(tag, hmac.new(key, nonce + body, hashlib.sha256).digest()):
        raise ValueError("not ours")
    return (int.from_bytes(body, "big") ^ int.from_bytes(_stream(key, nonce, len(body)), "big")).to_bytes(len(body), "big")


class Line:
    """me, other: "vm" or "pc". Each end force-pushes one file to its own ref and watches the other's."""

    def __init__(self, folder, remote, run, me, other):
        self.folder, self.remote, self.me, self.other = Path(folder), remote, f"refs/stage/{run}-{me}", f"refs/stage/{run}-{other}"
        self.folder.mkdir(parents=True, exist_ok=True)
        self.seen, self.key, self.secret = "", None, secrets.randbits(512)
        self.git("init", "-q")
        self.git("config", "user.name", "Quinn stage"); self.git("config", "user.email", "stage@example.invalid")
        self.git("config", "gc.auto", "0")

    def git(self, *args, check=True):
        done = subprocess.run(["git", *args], cwd=self.folder, capture_output=True, creationflags=NO_WINDOW)
        if check and done.returncode:
            raise OSError(done.stderr.decode("utf-8", "replace")[-400:].replace(self.remote, "REMOTE"))
        return done.stdout

    def put(self, blob: bytes):
        (self.folder / "m").write_bytes(blob)
        sha = self.git("hash-object", "-w", "m").decode().strip()
        done = subprocess.run(["git", "mktree"], cwd=self.folder, input=f"100644 blob {sha}\tm\n".encode(), capture_output=True, creationflags=NO_WINDOW)
        commit = self.git("commit-tree", done.stdout.decode().strip(), "-m", "stage").decode().strip()
        for again in range(5):
            try:
                self.git("push", "-q", "-f", self.remote, f"{commit}:{self.me}"); return
            except OSError:
                if again == 4: raise
                time.sleep(1 + again)

    def get(self, timeout=600):
        end = time.time() + timeout
        while time.time() < end:
            line = self.git("ls-remote", self.remote, self.other, check=False).decode().split()
            if line and line[0] != self.seen:
                try:
                    self.git("fetch", "-q", "--depth", "1", self.remote, self.other)
                    blob = self.git("cat-file", "blob", "FETCH_HEAD:m")
                    self.seen = line[0]; return blob
                except OSError:
                    pass
            time.sleep(0.4)
        raise TimeoutError("nothing came over the line")

    def hello(self, first, timeout=1500):
        """The end that is `first` speaks first. Both then hold the same key."""
        mine = pow(2, self.secret, P).to_bytes(256, "big")
        if first: self.put(mine)
        theirs = int.from_bytes(self.get(timeout), "big")
        if not 2 < theirs < P - 2: raise ValueError("bad greeting")
        if not first: self.put(mine)
        self.key = hashlib.sha256(pow(theirs, self.secret, P).to_bytes(256, "big")).digest()

    def send(self, thing): self.put(seal(self.key, gzip.compress(json.dumps(thing).encode(), 5)))
    def receive(self, timeout=600): return json.loads(gzip.decompress(unseal(self.key, self.get(timeout))))

    def close(self):
        self.git("push", "-q", self.remote, f":{self.me}", check=False)
