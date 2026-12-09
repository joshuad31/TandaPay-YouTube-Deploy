#!/usr/bin/env python3
import json
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BASE70 = ROOT / "baseline-sixdecimal-receipts-70.json"
BASE12 = ROOT.parent / "defector-refund-fix" / "capped-refund-defection-receipt.json"
DAI70 = ROOT / "capped-receipts-70.json"
DAI12 = ROOT / "capped-refund-defection-12.json"


def load(path):
    return json.loads(path.read_text())


def human(raw, decimals):
    value = Decimal(int(raw)) / (Decimal(10) ** decimals)
    text = format(value, "f")
    return text.rstrip("0").rstrip(".") if "." in text else text


def scenario(report, label, name):
    for cfg in report["configurations"]:
        if cfg["label"] == label:
            return cfg, cfg["scenarios"][name]
    raise KeyError((label, name))


def row(name, base, dai, base_decimals=6, dai_decimals=18):
    base_cfg, base_s = base
    dai_cfg, dai_s = dai
    result = {
        "scenario": name,
        "base_transactions": base_s.get("transactions"),
        "dai_transactions": dai_s.get("transactions"),
        "base_total_gas": base_s.get("totalGasUsed"),
        "dai_total_gas": dai_s.get("totalGasUsed"),
        "base_max_gas": base_s.get("maxGasUsed"),
        "dai_max_gas": dai_s.get("maxGasUsed"),
        "base_maintenance_calls": base_s.get("maintenanceCalls"),
        "dai_maintenance_calls": dai_s.get("maintenanceCalls"),
        "base_maintenance_gas": base_s.get("maintenanceGasUsed"),
        "dai_maintenance_gas": dai_s.get("maintenanceGasUsed"),
    }
    for key in ("walletPaid", "expectedPush", "actualPush", "refundCreditBefore"):
        if key in base_s or key in dai_s:
            result[f"base_{key}_human"] = human(base_s[key], base_decimals) if key in base_s else None
            result[f"dai_{key}_human"] = human(dai_s[key], dai_decimals) if key in dai_s else None
    if "pageGas" in base_s or "pageGas" in dai_s:
        result["base_page_gas"] = [x["gasUsed"] for x in base_s.get("pageGas", [])]
        result["dai_page_gas"] = [x["gasUsed"] for x in dai_s.get("pageGas", [])]
    return result


def main():
    b70, d70, b12, d12 = load(BASE70), load(DAI70), load(BASE12), load(DAI12)
    rows = []
    for name in ("refund-sweep-70", "paid-invalid-70"):
        rows.append(row(name, scenario(b70, "70x14", name), scenario(d70, "70x14", name)))
    rows.append(row("refund-defection", scenario(b12, "12x3", "refund-defection"), scenario(d12, "12x3", "refund-defection")))
    output = {
        "base_post_creation_cap": b70["postCreationGasCap"],
        "dai_post_creation_cap": d70["postCreationGasCap"],
        "base_creation_cap": b70["createGasCap"],
        "dai_creation_cap": d70["createGasCap"],
        "base_70_creation_gas": b70["configurations"][0]["creationTotalGas"],
        "dai_70_creation_gas": d70["configurations"][0]["creationTotalGas"],
        "base_70_setup_gas": b70["configurations"][0]["setupTotalGas"],
        "dai_70_setup_gas": d70["configurations"][0]["setupTotalGas"],
        "base_12_creation_gas": b12["configurations"][0]["creationTotalGas"],
        "dai_12_creation_gas": d12["configurations"][0]["creationTotalGas"],
        "base_12_setup_gas": b12["configurations"][0]["setupTotalGas"],
        "dai_12_setup_gas": d12["configurations"][0]["setupTotalGas"],
        "rows": rows,
        "non_comparable": ["fracture-queue-70: preserved baseline scenario is incomplete and has no valid final summary"],
    }
    print(json.dumps(output, indent=2))


if __name__ == "__main__":
    main()
