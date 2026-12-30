// Saved reviews. They live in the artifact's private database; this browser's storage holds them until it answers, or if it never does.
const KEY = 'chess-review-games';
const local = { get() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } }, set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); return true; } catch { return false; } } };
export const prefs = { get() { try { return JSON.parse(localStorage.getItem('chess-review-prefs')) || {}; } catch { return {}; } }, set(v) { try { localStorage.setItem('chess-review-prefs', JSON.stringify(v)); } catch {} } };

export const store = {
  games: local.get(), col: null, note: '',
  async connect(changed) {
    try {
      const [db, user] = await Promise.all([self.claude?.use?.('db'), self.claude?.use?.('user')]);
      const id = db && user && await user.id();
      if (!id) return;
      const path = 'data/users/' + id, ref = g => db.doc(path + '/' + g.id);
      const snap = await db.collection(path).get();
      const saved = snap.docs.map(d => d.data());
      for (const g of this.games.filter(g => !saved.some(s => s.id === g.id))) { await ref(g).set(g); saved.push(g); }
      this.col = ref;
      this.games = saved;
      local.set([]);
      this.sort(); changed();
    } catch (e) { console.warn('Saved games unavailable', e); }
  },
  sort() { this.games.sort((a, b) => b.created - a.created); },
  async save(g) {
    this.games = [g, ...this.games.filter(x => x.id !== g.id)]; this.sort();
    try { if (this.col) await this.col(g).set(g); else if (!local.set(this.games)) return false; return true; } catch { return false; }
  },
  async remove(id) {
    const g = this.games.find(x => x.id === id);
    if (this.col) await this.col(g).delete();
    this.games = this.games.filter(x => x.id !== id);
    if (!this.col) local.set(this.games);
  },
};
