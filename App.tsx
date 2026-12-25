import React, { useEffect, useMemo, useState } from "react";
import {
  Alert, SafeAreaView, ScrollView, Share, StatusBar, StyleSheet,
  Text, TextInput, TouchableOpacity, View
} from "react-native";
import * as SQLite from "expo-sqlite";

type Period = { id: number; start_date: string; end_date: string | null };
type Prediction = {
  average: number | null;
  nextDate: string | null;
  ovulation: string | null;
  fertileStart: string | null;
  fertileEnd: string | null;
  confidence: string;
};

const dbPromise = SQLite.openDatabaseAsync("period_tracker.db");

function dateKey(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function parseDate(s: string) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}
function addDays(s: string, days: number) {
  const d = parseDate(s);
  d.setDate(d.getDate() + days);
  return dateKey(d);
}
function diffDays(a: string, b: string) {
  return Math.round((parseDate(b).getTime() - parseDate(a).getTime()) / 86400000);
}
function validDate(s: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = parseDate(s);
  return !Number.isNaN(d.getTime()) && dateKey(d) === s;
}
function pretty(s: string | null) {
  if (!s) return "Belum cukup data";
  return parseDate(s).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
}
function prediction(periods: Period[]): Prediction {
  const sorted = [...periods].sort((a, b) => a.start_date.localeCompare(b.start_date));
  const lengths: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const n = diffDays(sorted[i - 1].start_date, sorted[i].start_date);
    if (n >= 15 && n <= 60) lengths.push(n);
  }
  if (lengths.length === 0) {
    return { average: null, nextDate: null, ovulation: null, fertileStart: null, fertileEnd: null, confidence: "Catat minimal 2 tanggal mulai haid untuk melihat perkiraan awal." };
  }
  const recent = lengths.slice(-6);
  const avg = Math.round(recent.reduce((a, b) => a + b, 0) / recent.length);
  const last = sorted[sorted.length - 1].start_date;
  const next = addDays(last, avg);
  const ovulation = addDays(next, -14);
  return {
    average: avg,
    nextDate: next,
    ovulation,
    fertileStart: addDays(ovulation, -5),
    fertileEnd: addDays(ovulation, 1),
    confidence: lengths.length < 3
      ? "Perkiraan awal. Tambahkan beberapa siklus lagi agar rata-rata lebih bermakna."
      : "Perkiraan berdasarkan hingga 6 siklus terakhir. Siklus alami bisa berubah."
  };
}

export default function App() {
  const [periods, setPeriods] = useState<Period[]>([]);
  const [start, setStart] = useState(dateKey(new Date()));
  const [end, setEnd] = useState("");
  const [tab, setTab] = useState<"home" | "history">("home");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      const db = await dbPromise;
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS periods (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          start_date TEXT NOT NULL UNIQUE,
          end_date TEXT
        );
      `);
      const rows = await db.getAllAsync<Period>(
        "SELECT id, start_date, end_date FROM periods ORDER BY start_date DESC"
      );
      setPeriods(rows);
      setReady(true);
    })().catch(() => Alert.alert("Kesalahan", "Data lokal gagal dibaca."));
  }, []);

  const pred = useMemo(() => prediction(periods), [periods]);
  const latest = periods[0];

  async function savePeriod() {
    if (!validDate(start)) return Alert.alert("Tanggal tidak valid", "Gunakan format YYYY-MM-DD.");
    if (end && (!validDate(end) || end < start)) return Alert.alert("Tanggal selesai tidak valid", "Tanggal selesai harus sama atau setelah tanggal mulai.");
    try {
      const db = await dbPromise;
      await db.runAsync(
        "INSERT INTO periods (start_date, end_date) VALUES (?, ?) ON CONFLICT(start_date) DO UPDATE SET end_date=excluded.end_date",
        start, end || null
      );
      const rows = await db.getAllAsync<Period>("SELECT id, start_date, end_date FROM periods ORDER BY start_date DESC");
      setPeriods(rows);
      setEnd("");
      Alert.alert("Tersimpan", "Catatan menstruasi disimpan di perangkat ini.");
    } catch {
      Alert.alert("Tidak tersimpan", "Tanggal tersebut mungkin sudah tercatat.");
    }
  }

  async function removePeriod(id: number) {
    Alert.alert("Hapus catatan?", "Catatan ini akan dihapus dari perangkat.", [
      { text: "Batal", style: "cancel" },
      { text: "Hapus", style: "destructive", onPress: async () => {
        const db = await dbPromise;
        await db.runAsync("DELETE FROM periods WHERE id = ?", id);
        setPeriods(await db.getAllAsync<Period>("SELECT id, start_date, end_date FROM periods ORDER BY start_date DESC"));
      }}
    ]);
  }

  async function shareReport() {
    const message = [
      "Ringkasan siklus menstruasi",
      `Haid terakhir: ${latest ? pretty(latest.start_date) : "Belum dicatat"}`,
      `Rata-rata siklus: ${pred.average ? `${pred.average} hari` : "Belum cukup data"}`,
      `Perkiraan haid berikutnya: ${pretty(pred.nextDate)}`,
      `Perkiraan ovulasi: ${pretty(pred.ovulation)}`,
      `Perkiraan jendela subur: ${pred.fertileStart && pred.fertileEnd ? `${pretty(pred.fertileStart)} – ${pretty(pred.fertileEnd)}` : "Belum cukup data"}`,
      "",
      "Catatan: Semua tanggal prediksi adalah estimasi, bukan kepastian dan bukan metode kontrasepsi."
    ].join("\n");
    try { await Share.share({ message }); }
    catch { Alert.alert("Gagal membagikan", "Coba lagi."); }
  }

  if (!ready) {
    return <SafeAreaView style={styles.container}><Text style={styles.loading}>Menyiapkan data lokal...</Text></SafeAreaView>;
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFF5F8" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.brand}>Bloom</Text>
        <Text style={styles.subtitle}>Kalender siklus menstruasi</Text>
        <View style={styles.tabs}>
          <TouchableOpacity onPress={() => setTab("home")} style={[styles.tab, tab === "home" && styles.activeTab]}><Text style={styles.tabText}>Ringkasan</Text></TouchableOpacity>
          <TouchableOpacity onPress={() => setTab("history")} style={[styles.tab, tab === "history" && styles.activeTab]}><Text style={styles.tabText}>Riwayat</Text></TouchableOpacity>
        </View>

        {tab === "home" ? <>
          <View style={styles.hero}>
            <Text style={styles.heroLabel}>Perkiraan haid berikutnya</Text>
            <Text style={styles.heroDate}>{pretty(pred.nextDate)}</Text>
            <Text style={styles.heroSmall}>{pred.average ? `Rata-rata siklus ${pred.average} hari` : "Tambahkan catatan haid untuk mulai menghitung"}</Text>
          </View>

          <View style={styles.grid}>
            <View style={styles.metric}><Text style={styles.metricLabel}>Haid terakhir</Text><Text style={styles.metricValue}>{latest ? pretty(latest.start_date) : "Belum ada"}</Text></View>
            <View style={styles.metric}><Text style={styles.metricLabel}>Perkiraan ovulasi</Text><Text style={styles.metricValue}>{pretty(pred.ovulation)}</Text></View>
            <View style={styles.metric}><Text style={styles.metricLabel}>Jendela subur</Text><Text style={styles.metricValue}>{pred.fertileStart && pred.fertileEnd ? `${pretty(pred.fertileStart)}\ns/d ${pretty(pred.fertileEnd)}` : "Belum cukup data"}</Text></View>
            <View style={styles.metric}><Text style={styles.metricLabel}>Jumlah catatan</Text><Text style={styles.metricValue}>{periods.length}</Text></View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Catat menstruasi</Text>
            <Text style={styles.fieldLabel}>Tanggal mulai (YYYY-MM-DD)</Text>
            <TextInput value={start} onChangeText={setStart} placeholder="2026-12-25" style={styles.input} autoCapitalize="none" />
            <Text style={styles.fieldLabel}>Tanggal selesai (opsional)</Text>
            <TextInput value={end} onChangeText={setEnd} placeholder="2026-12-29" style={styles.input} autoCapitalize="none" />
            <TouchableOpacity style={styles.primaryButton} onPress={savePeriod}><Text style={styles.primaryText}>Simpan catatan</Text></TouchableOpacity>
          </View>

          <View style={styles.note}>
            <Text style={styles.noteTitle}>Tentang prediksi</Text>
            <Text style={styles.noteText}>{pred.confidence}</Text>
            <Text style={styles.noteText}>Masa subur dan ovulasi hanya perkiraan kalender. Jangan gunakan untuk mencegah kehamilan. Aplikasi ini bukan alat diagnosis medis.</Text>
          </View>
          <TouchableOpacity style={styles.shareButton} onPress={shareReport}><Text style={styles.shareText}>Bagikan ringkasan lewat WhatsApp</Text></TouchableOpacity>
        </> : <>
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Riwayat menstruasi</Text>
            {periods.length === 0 ? <Text style={styles.empty}>Belum ada catatan.</Text> : periods.map(p => (
              <View key={p.id} style={styles.historyRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.historyDate}>{pretty(p.start_date)}</Text>
                  <Text style={styles.historySub}>{p.end_date ? `Selesai ${pretty(p.end_date)}` : "Tanggal selesai belum dicatat"}</Text>
                </View>
                <TouchableOpacity onPress={() => removePeriod(p.id)}><Text style={styles.delete}>Hapus</Text></TouchableOpacity>
              </View>
            ))}
          </View>
        </>}
        <Text style={styles.footer}>Data tersimpan di perangkat ini. Tidak ada akun dan tidak ada sinkronisasi cloud.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFF5F8" },
  content: { padding: 20, paddingBottom: 36 },
  loading: { margin: 24, color: "#71394F" },
  brand: { fontSize: 32, fontWeight: "800", color: "#B94370", letterSpacing: 0.3 },
  subtitle: { fontSize: 14, color: "#8C6677", marginTop: 2, marginBottom: 18 },
  tabs: { flexDirection: "row", backgroundColor: "#F9E4EC", borderRadius: 14, padding: 4, marginBottom: 16 },
  tab: { flex: 1, padding: 11, alignItems: "center", borderRadius: 11 },
  activeTab: { backgroundColor: "#FFFFFF" },
  tabText: { color: "#8C526B", fontWeight: "700" },
  hero: { backgroundColor: "#EFA9C2", borderRadius: 22, padding: 20, marginBottom: 14 },
  heroLabel: { color: "#6E2F49", fontSize: 13, fontWeight: "700" },
  heroDate: { color: "#512337", fontSize: 23, fontWeight: "800", marginTop: 8 },
  heroSmall: { color: "#71394F", fontSize: 12, marginTop: 8 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 14 },
  metric: { width: "48%", minHeight: 94, backgroundColor: "#FFFFFF", borderRadius: 16, padding: 13, borderWidth: 1, borderColor: "#F4DCE5" },
  metricLabel: { fontSize: 11, color: "#956B7C", fontWeight: "600" },
  metricValue: { fontSize: 14, color: "#5C3043", fontWeight: "700", marginTop: 8 },
  card: { backgroundColor: "#FFFFFF", borderRadius: 18, padding: 17, borderWidth: 1, borderColor: "#F4DCE5", marginBottom: 14 },
  sectionTitle: { fontSize: 17, fontWeight: "800", color: "#65364B", marginBottom: 13 },
  fieldLabel: { fontSize: 12, fontWeight: "700", color: "#8A5A70", marginBottom: 6, marginTop: 8 },
  input: { backgroundColor: "#FFF7FA", borderWidth: 1, borderColor: "#EBC8D6", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, color: "#512337" },
  primaryButton: { backgroundColor: "#C64F7D", borderRadius: 13, padding: 14, alignItems: "center", marginTop: 15 },
  primaryText: { color: "#FFFFFF", fontWeight: "800" },
  note: { backgroundColor: "#FCEAF0", padding: 15, borderRadius: 16, marginBottom: 14 },
  noteTitle: { color: "#71394F", fontWeight: "800", marginBottom: 6 },
  noteText: { color: "#80576A", fontSize: 12, lineHeight: 18, marginBottom: 5 },
  shareButton: { borderWidth: 1, borderColor: "#C64F7D", borderRadius: 14, padding: 14, alignItems: "center" },
  shareText: { color: "#B94370", fontWeight: "800" },
  historyRow: { flexDirection: "row", alignItems: "center", borderTopWidth: 1, borderTopColor: "#F7E7ED", paddingVertical: 13 },
  historyDate: { color: "#5C3043", fontWeight: "700" },
  historySub: { color: "#9A7484", fontSize: 11, marginTop: 4 },
  delete: { color: "#B94370", fontWeight: "700", padding: 8 },
  empty: { color: "#9A7484", paddingVertical: 12 },
  footer: { textAlign: "center", color: "#A17D8D", fontSize: 10, marginTop: 18, lineHeight: 15 }
});
