#!/usr/bin/env python3
"""
Fine-tune a tiny PEFT LoRA adapter on OniyaSpec JSONL examples.
Auto-selects device: CUDA -> Intel Arc XPU -> Apple MPS -> CPU.

Usage:
  pip install torch transformers peft datasets
  # On Intel Arc (Windows native Python recommended):
  #   pip install torch --index-url https://download.pytorch.org/whl/xpu
  python scripts/train-lora.py --base Qwen/Qwen2.5-0.5B-Instruct --data data/oniyaspec-lora.jsonl --out dist-lora
"""

import argparse
import os
import torch
from datasets import load_dataset
from peft import LoraConfig, get_peft_model
from transformers import AutoModelForCausalLM, AutoTokenizer, Trainer, TrainingArguments


def detect_device():
    if torch.cuda.is_available():
        return "cuda", torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16
    if hasattr(torch, "xpu") and torch.xpu.is_available():
        return "xpu", torch.bfloat16
    if hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
        return "mps", torch.float16
    return "cpu", torch.float32


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", default="Qwen/Qwen2.5-0.5B-Instruct")
    parser.add_argument("--data", default="data/oniyaspec-lora.jsonl")
    parser.add_argument("--out", default="dist-lora/oniyaspec-lora")
    parser.add_argument("--epochs", type=int, default=3)
    parser.add_argument("--rank", type=int, default=8)
    parser.add_argument("--lr", type=float, default=2e-4)
    parser.add_argument("--batch-size", type=int, default=4)
    parser.add_argument("--max-len", type=int, default=384)
    args = parser.parse_args()

    device, dtype = detect_device()
    print(f"[OniyaSpec LoRA] device={device} dtype={dtype} base={args.base}")

    tokenizer = AutoTokenizer.from_pretrained(args.base)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token

    model = AutoModelForCausalLM.from_pretrained(
        args.base,
        torch_dtype=dtype,
    ).to(device)

    lora_cfg = LoraConfig(
        r=args.rank,
        lora_alpha=args.rank * 2,
        target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"],
        lora_dropout=0.05,
        bias="none",
        task_type="CAUSAL_LM",
    )
    model = get_peft_model(model, lora_cfg)
    model.print_trainable_parameters()

    ds = load_dataset("json", data_files=args.data, split="train")

    def tokenize_row(row):
        text = tokenizer.apply_chat_template(row["messages"], tokenize=False)
        enc = tokenizer(
            text,
            truncation=True,
            max_length=args.max_len,
            padding="max_length",
        )
        enc["labels"] = [
            tok if tok != tokenizer.pad_token_id else -100
            for tok in enc["input_ids"]
        ]
        return enc

    tok_ds = ds.map(tokenize_row, remove_columns=ds.column_names)

    train_args = TrainingArguments(
        output_dir=args.out,
        num_train_epochs=args.epochs,
        per_device_train_batch_size=args.batch_size,
        gradient_accumulation_steps=2,
        learning_rate=args.lr,
        logging_steps=10,
        save_strategy="epoch",
        bf16=(dtype == torch.bfloat16 and device in ("cuda", "xpu")),
        fp16=(dtype == torch.float16 and device == "cuda"),
        use_cpu=(device == "cpu"),
        report_to="none",
    )

    trainer = Trainer(
        model=model,
        args=train_args,
        train_dataset=tok_ds,
    )
    trainer.train()

    os.makedirs(args.out, exist_ok=True)
    model.save_pretrained(args.out)
    tokenizer.save_pretrained(args.out)
    print(f"[OniyaSpec LoRA] Saved adapter to {args.out}")


if __name__ == "__main__":
    main()
