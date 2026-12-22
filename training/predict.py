"""Optional local experiment, isolated from all Kaal research features."""
from train import predict

if __name__ == "__main__":
    print("Research experiment only. Use public examples. Empty line to quit.")
    while True:
        text = input("Passage > ").strip()
        if not text:
            break
        print("Experimental role guess", predict([{"text": text}])[0])
