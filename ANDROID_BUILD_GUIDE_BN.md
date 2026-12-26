# REAL DHAKA CITY — Android 15 APK Build Guide (বাংলা)

## ১. বর্তমান প্রজেক্ট পরীক্ষার ফলাফল (Audit Summary)
আপনার বর্তমান প্রজেক্টটি কোনো সাধারণ ওয়েবসাইট নয় — এটি ইতিমধ্যেই **Three.js + WebGL2** দিয়ে তৈরি একটি সম্পূর্ণ playable 3D Open-World Dhaka City গেম:
- ২২+ ঢাকার ল্যান্ডমার্ক ও সংযুক্ত রাস্তা (`src/game/worldData.ts`, `src/game/cityBuilder.ts`)
- ২টি Playable Character: **Arafat Rahman** ও **Rafi Hasan** (`src/game/characterBuilder.ts`)
- ৯টি ড্রাইভেবল গাড়ি, ২৬টি Traffic AI গাড়ি ও ৩৪টি NPC (`src/game/vehicleBuilder.ts`, `src/game/engine.ts`)
- ৭-পর্বের রিয়েল-টাইম 3D Entry Cinematic, ৫টি বাংলা/ইংরেজি মিশন (`src/game/missions.ts`)
- ডাইনামিক দিন-রাত, বৃষ্টি, বজ্রপাত, প্রসিডিউরাল অডিও এবং অফলাইন Auto-Save (`src/game/saveSystem.ts`)
- কোনো External Asset ZIP ছাড়াই সব টেক্সচার কোডের মাধ্যমেই তৈরি হয় (`src/game/textures.ts`)।

### গুরুত্বপূর্ণ সত্যতা (Honest Technical Note)
- এই AI Studio সার্ভারে Java JDK, Gradle, Android SDK বা Godot/Unity/Unreal নেই, তাই **এখানে কোনো ভুয়া বা 0B APK তৈরি করা হয়নি**।
- প্রস্তুত করা **`android/` + GitHub Actions** সেটআপটি আপনার বর্তমান **Three.js 3D গেমকে** Capacitor 7-এর মাধ্যমে Android 15 (API 35) হার্ডওয়্যার-অ্যাক্সিলারেটেড WebGL2 APK (`com.realdhakacity.game`) হিসেবে কম্পাইল করবে — কোনো কম্পিউটার ছাড়াই।
- যদি আপনি ভবিষ্যতে WebView ছাড়া সম্পূর্ণ **Native C++/Vulkan 3D Engine (Godot 4)**-এ যেতে চান, তার সম্পূর্ণ পরিকল্পনা **`NATIVE_ENGINE_MIGRATION_PLAN.md`** ফাইলে দেওয়া আছে।

---

## ২. এই APK-তে যা যা কনফিগার করা হয়েছে
- **Package Name:** `com.realdhakacity.game`
- **Target Android:** Android 15 (`compileSdkVersion 35`, `targetSdkVersion 35`, `minSdkVersion 24`)
- **Landscape Mandatory:** `sensorLandscape` লক (`AndroidManifest.xml` + `MainActivity.java` + `screen.orientation.lock`)
- **Fullscreen Immersive Mode:** Status bar ও Navigation bar স্বয়ংক্রিয়ভাবে লুকানো থাকে (`WindowInsetsControllerCompat`)
- **Redmi / 4GB RAM Optimization:**
  - `android:largeHeap="true"` ও `android:hardwareAccelerated="true"`
  - WebGL2 GPU Hardware Layer (`View.LAYER_TYPE_HARDWARE`)
  - Android 4GB RAM ডিভাইসে স্বয়ংক্রিয়ভাবে **Medium** গ্রাফিক্স, সর্বোচ্চ **4x Anisotropy**, এবং অপ্টিমাইজড draw distance চালু হয়
  - ৩GB বা কম RAM হলে স্বয়ংক্রিয়ভাবে **Low** প্রিসেট চালু হয়
- **Zero External Assets:** সব কিছু APK-এর ভেতরেই প্যাক করা থাকে (ইন্টারনেট ছাড়াও খেলা যাবে)।

---

## ৩. কম্পিউটার ছাড়াই আসল APK Build ও Download করার নিয়ম (GitHub Actions)
1. নিচের চ্যাটে দেখানো **GitHub** বাটনে ক্লিক করে এই প্রজেক্টটি আপনার একটি GitHub Repository-তে Push করুন।
2. Push করার সাথে সাথেই **`.github/workflows/build-android-apk.yml`** স্বয়ংক্রিয়ভাবে চালু হয়ে যাবে (অথবা GitHub Repo → **Actions** ট্যাব → **Build REAL DHAKA CITY Android APK** → **Run workflow** চাপুন)।
3. Build সফল হলে (~৪–৭ মিনিট):
   - আপনার GitHub Repo → **Releases** → **`latest-apk`** পেজ থেকে সরাসরি **`REAL-DHAKA-CITY-debug.apk`** ডাউনলোড করুন।
   - অথবা **Actions** → সফল Build-এর নিচে **Artifacts** → **`REAL-DHAKA-CITY-debug-apk`** ডাউনলোড করুন।
   - Workflow নিজেই যাচাই করবে APK-টি **১ MB-এর বড়**, ZIP-অখণ্ড, এবং সঠিক Package Name **`com.realdhakacity.game`**।

---

## ৪. Redmi Android 15 ফোনে Install করার নিয়ম
1. ডাউনলোড করা **`REAL-DHAKA-CITY-debug.apk`** ফাইলে ট্যাপ করুন।
2. *"Install unknown apps"* চাইলে Chrome/File Manager-এর জন্য **Allow from this source** চালু করুন।
3. **Install** → **Open** চাপুন।
4. গেমটি স্বয়ংক্রিয়ভাবে **Landscape Mode**-এ ফুলস্ক্রিনে চালু হবে।

### টিপস (Redmi / HyperOS 4GB RAM)
- প্রথমবার খোলার পর ফোনের *Game Turbo* চালু থাকলে স্মুথ FPS পাবেন।
- যদি কখনো FPS কমে যায়, গেমের **Settings → Graphics** থেকে **Low** অথবা **Medium** নির্বাচন করুন।
