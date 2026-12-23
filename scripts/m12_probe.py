"""Dashboard and durable tagging queue verification on disposable pinned Stash."""
import json
from m1_probe import dev, running, sandbox, verify_schema


def main():
    with dev.locked(), sandbox(probe_helper=False):
        with running():
            verify_schema()
            dev.seed()
            ids = json.loads(dev.MAP.read_text())
            dev.npm("smoke", SMX_MODE="m12-create", SMX_LAB_DB=dev.config()["database"],
                    SMX_IDS=json.dumps([ids["empty"], ids["legacy"]]))
        with running():
            dev.npm("smoke", SMX_MODE="m12-reopen", SMX_LAB_DB=dev.config()["database"],
                    SMX_IDS=json.dumps([ids["empty"], ids["legacy"]]))


if __name__ == "__main__":
    main()
