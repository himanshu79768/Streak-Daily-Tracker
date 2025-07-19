// Firebase Integration
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-analytics.js";
import { getDatabase, ref, set, get, onValue } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js";

const firebaseConfig = {
    apiKey: "AIzaSyBuuerQP9EobQFaL0lOr4Pk_l_1duF9L4Q",
    authDomain: "analysis-82e03.firebaseapp.com",
    databaseURL: "https://analysis-82e03-default-rtdb.firebaseio.com",
    projectId: "analysis-82e03",
    storageBucket: "analysis-82e03.firebasestorage.app",
    messagingSenderId: "471858799087",
    appId: "1:471858799087:web:a3b6adda8d782c00c5161a",
    measurementId: "G-XK8RDVT4N1"
};
