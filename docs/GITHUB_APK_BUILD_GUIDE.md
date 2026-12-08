# GitHub দিয়ে Android APK তৈরি করার নির্দেশিকা

এই প্রজেক্টে `.github/workflows/build-apk.yml` যুক্ত করা হয়েছে, যাতে প্রজেক্টটি GitHub-এ sync/push করলেই স্বয়ংক্রিয়ভাবে টেস্ট চলে এবং Android APK বিল্ড হয়।

## ১. স্বয়ংক্রিয় Debug APK বিল্ড (কোনো সেটআপ ছাড়াই)

1. আপনার প্রজেক্টটি GitHub রিপোজিটরিতে Push / Sync করুন।
2. GitHub রিপোজিটরির **Actions** ট্যাবে যান।
3. **Build Android APK (Smart Khata Pro)** ওয়ার্কফ্লো চালু হবে এবং সম্পন্ন হলে নিচে **Artifacts** সেকশন থেকে **`smart-khata-pro-debug-apk`** (`app-debug.apk`) ডাউনলোড করে ফোনে ইনস্টল করতে পারবেন।

## ২. ঐচ্ছিক: Signed Release APK এবং Play Store AAB তৈরি

আপনি যদি রিলিজ-সাইনড APK ও AAB পেতে চান, তাহলে GitHub রিপোজিটরির **Settings → Secrets and variables → Actions** এ নিচের ৩টি Secret যোগ করুন:

1. `RELEASE_KEYSTORE_BASE64` — আপনার `.jks` কী-স্টোর ফাইলের Base64 টেক্সট (`base64 -w 0 my-upload-key.jks`)। কী-স্টোরের alias হতে হবে `upload`।
2. `RELEASE_STORE_PASSWORD` — Keystore পাসওয়ার্ড।
3. `RELEASE_KEY_PASSWORD` — Key পাসওয়ার্ড।

এই ৩টি Secret সেট করা থাকলে পরবর্তী প্রতিটি Push-এ **`smart-khata-pro-release-apk`** এবং **`smart-khata-pro-release-aab`** স্বয়ংক্রিয়ভাবে তৈরি হয়ে Artifacts-এ যুক্ত হবে।
