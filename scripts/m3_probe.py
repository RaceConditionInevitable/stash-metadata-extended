"""Run synchronization against a fresh, guarded v0.32.1 lab."""

from m1_probe import dev, exercise, running, sandbox, verify_schema

if __name__ == "__main__":
    with dev.locked(), sandbox(), running():
        verify_schema()
        dev.seed()
        exercise("sync")
    print("M3 lab stopped and removed")
