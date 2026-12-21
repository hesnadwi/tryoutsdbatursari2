// Konfigurasi Database Online (Firebase Firestore)
// Ubah USE_FIREBASE ke true setelah mengisi kredensial project Firebase Anda.
// Jika false, aplikasi otomatis menggunakan localStorage browser agar langsung bisa diuji offline.

window.DB_CONFIG = {
  USE_FIREBASE: false,
  firebaseConfig: {
    apiKey: "ISI_API_KEY_FIREBASE",
    authDomain: "ISI_PROJECT_ID.firebaseapp.com",
    projectId: "ISI_PROJECT_ID",
    storageBucket: "ISI_PROJECT_ID.appspot.com",
    messagingSenderId: "ISI_SENDER_ID",
    appId: "ISI_APP_ID"
  }
};

window.CloudDB = {
  db: null,
  init() {
    if (window.DB_CONFIG.USE_FIREBASE && window.firebase) {
      try {
        if (!firebase.apps.length) {
          firebase.initializeApp(window.DB_CONFIG.firebaseConfig);
        }
        this.db = firebase.firestore();
        console.log("Firebase Firestore aktif.");
      } catch (e) {
        console.warn("Gagal memuat Firebase, beralih ke localStorage:", e);
      }
    }
  },
  async saveResult(result) {
    if (this.db) {
      await this.db.collection("hasil_ujian").doc(result.id).set(result);
    }
  },
  async loadResults() {
    if (this.db) {
      const snap = await this.db.collection("hasil_ujian").get();
      return snap.docs.map(d => d.data());
    }
    return null;
  },
  async deleteResult(id) {
    if (this.db) {
      await this.db.collection("hasil_ujian").doc(id).delete();
    }
  }
};
