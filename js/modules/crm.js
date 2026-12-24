import { supabase } from '../supabase-config.js';
import { formatDate, formatRupiah, escapeHtml, getStatusBadge, showToast } from '../utils.js';

function normalizeWaPhone(phone) {
  let digits = String(phone || '').replace(/[^0-9]/g, '');
  if (digits.startsWith('0')) digits = '62' + digits.slice(1);
  return digits;
}

export async function loadCRM(currentProfile) {
  const container = document.getElementById('section-crm');
  if (!supabase) return;

  try {
    const [custRes, ordRes, intRes] = await Promise.all([
      supabase.from('customers').select('*').order('created_at', { ascending: false }),
      supabase.from('orders').select('id, order_number, customer_id, selling_price, payment_status, fulfillment_status, courier, tracking_number, designs(design_code)').order('order_date', { ascending: false }),
      supabase.from('crm_interactions').select('*, customers(full_name, phone)').order('created_at', { ascending: false }).limit(30),
    ]);

    if (custRes.error) throw custRes.error;
    if (ordRes.error) throw ordRes.error;
    if (intRes.error) throw intRes.error;

    const customers = custRes.data || [];
    const orders = ordRes.data || [];
    const interactions = intRes.data || [];

    const byCustomer = {};
    orders.forEach((o) => {
      if (!byCustomer[o.customer_id]) {
        byCustomer[o.customer_id] = { paidCount: 0, pendingCount: 0, spent: 0, latestOrder: o };
      }
      if (o.payment_status === 'lunas') {
        byCustomer[o.customer_id].paidCount += 1;
        byCustomer[o.customer_id].spent += Number(o.selling_price || 0);
      } else if (o.payment_status === 'belum_lunas') {
        byCustomer[o.customer_id].pendingCount += 1;
      }
    });

    const totalPendingCustomers = customers.filter((c) => (byCustomer[c.id]?.pendingCount || 0) > 0).length;
    const repeatCustomers = customers.filter((c) => (byCustomer[c.id]?.paidCount || 0) >= 2 || c.segment === 'repeat').length;
    const vipCustomers = customers.filter((c) => c.segment === 'vip').length;

    container.innerHTML = `
      <div class="mb-5">
        <p class="text-[11px] font-bold uppercase tracking-widest text-blue-600">Manajemen Relasi Pelanggan</p>
        <h2 class="text-2xl font-extrabold text-neutral-950">CRM &amp; Follow-up WhatsApp</h2>
        <p class="text-xs text-zinc-500">Pantau pelanggan menunggu bayar, segmen VIP/Repeat, dan catat riwayat komunikasi WhatsApp.</p>
      </div>

      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <div class="bg-white rounded-2xl border border-zinc-200 p-4">
          <p class="text-xs text-zinc-500">Total Pelanggan</p>
          <p class="text-xl font-extrabold text-neutral-950 tabular-nums">${customers.length}</p>
        </div>
        <div class="bg-white rounded-2xl border border-zinc-200 p-4">
          <p class="text-xs text-zinc-500">Menunggu Bayar</p>
          <p class="text-xl font-extrabold text-amber-600 tabular-nums">${totalPendingCustomers}</p>
        </div>
        <div class="bg-white rounded-2xl border border-zinc-200 p-4">
          <p class="text-xs text-zinc-500">Repeat Buyer</p>
          <p class="text-xl font-extrabold text-blue-600 tabular-nums">${repeatCustomers}</p>
        </div>
        <div class="bg-neutral-950 text-white rounded-2xl p-4">
          <p class="text-xs text-zinc-400">Pelanggan VIP</p>
          <p class="text-xl font-extrabold tabular-nums">${vipCustomers}</p>
        </div>
      </div>

      <!-- Form Catat Follow-up Interaksi CRM -->
      <form id="form-crm-log" class="bg-white rounded-2xl border border-zinc-200 p-4 mb-5 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <select name="customer_id" required class="px-3 py-2 rounded-xl border border-zinc-300 bg-white text-xs">
          ${customers.map((c) => `<option value="${c.id}">${escapeHtml(c.full_name)} (${escapeHtml(c.phone || '-')})</option>`).join('')}
        </select>
        <select name="interaction_type" class="px-3 py-2 rounded-xl border border-zinc-300 bg-white text-xs">
          <option value="chat_wa">Chat WA</option>
          <option value="konfirmasi_bayar">Konfirmasi Bayar</option>
          <option value="follow_up_promo">Follow-up Promo</option>
          <option value="komplain">Komplain</option>
          <option value="lainnya">Lainnya</option>
        </select>
        <input name="next_follow_up" type="date" title="Jadwal follow-up berikutnya (opsional)" class="px-3 py-2 rounded-xl border border-zinc-300 text-xs" />
        <input name="notes" required placeholder="Catatan hasil chat / follow-up..." class="px-3 py-2 rounded-xl border border-zinc-300 text-xs" />
        <div class="sm:col-span-4">
          <button type="submit" class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition">
            Simpan Log Interaksi
          </button>
        </div>
      </form>

      <!-- Tabel Segmen & Template WA -->
      <div class="bg-white rounded-2xl border border-zinc-200 overflow-hidden mb-5">
        <div class="p-4 border-b border-zinc-100"><h3 class="text-sm font-bold text-neutral-950">Daftar Pelanggan &amp; Tindak Lanjut WA</h3></div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left">
            <thead class="bg-zinc-50 text-zinc-500">
              <tr>
                <th class="p-3">Pelanggan</th>
                <th class="p-3">Segmen</th>
                <th class="p-3 text-right">Order / Belanja</th>
                <th class="p-3">Status Terakhir</th>
                <th class="p-3 text-right">Aksi WA Cepat</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-zinc-100">
              ${customers.map((c) => {
                const st = byCustomer[c.id] || { paidCount: 0, pendingCount: 0, spent: 0, latestOrder: null };
                const waPhone = normalizeWaPhone(c.phone);
                const latest = st.latestOrder;
                const reminderMsg = latest
                  ? encodeURIComponent(`Halo ${c.full_name}, mengingatkan kembali pesanan ZEROTWIN Anda (${latest.order_number} - ${latest.designs?.design_code || ''}) masih menunggu pembayaran. Mohon konfirmasi dalam batas 24 jam agar desain tetap kami tahan untuk Anda.`)
                  : encodeURIComponent(`Halo ${c.full_name}, terima kasih sudah terhubung dengan ZEROTWIN!`);
                const promoMsg = encodeURIComponent(`Halo ${c.full_name}, ada rilisan desain eksklusif terbaru 1 desain = 1 pembeli di katalog ZEROTWIN. Yuk cek sebelum terkunci pembeli lain!`);
                const resiMsg = latest && latest.tracking_number
                  ? encodeURIComponent(`Halo ${c.full_name}, pesanan ZEROTWIN ${latest.order_number} sudah dikirim via ${latest.courier || 'kurir'} dengan nomor resi: ${latest.tracking_number}. Terima kasih!`)
                  : null;
                return `
                  <tr>
                    <td class="p-3 font-semibold text-neutral-900">
                      ${escapeHtml(c.full_name)}
                      <div class="text-[11px] font-normal text-zinc-400">${escapeHtml(c.phone || '-')} • ${escapeHtml(c.city || '-')}</div>
                    </td>
                    <td class="p-3">
                      <select class="sel-crm-seg px-2 py-1 rounded-lg border border-zinc-300 bg-white text-[11px] font-semibold" data-id="${c.id}">
                        <option value="baru" ${c.segment === 'baru' ? 'selected' : ''}>Baru</option>
                        <option value="repeat" ${c.segment === 'repeat' ? 'selected' : ''}>Repeat</option>
                        <option value="vip" ${c.segment === 'vip' ? 'selected' : ''}>VIP</option>
                      </select>
                    </td>
                    <td class="p-3 text-right tabular-nums">
                      <div class="font-bold text-neutral-900">${formatRupiah(st.spent)}</div>
                      <div class="text-[10px] text-zinc-400">${st.paidCount} lunas • ${st.pendingCount} pending</div>
                    </td>
                    <td class="p-3">${latest ? getStatusBadge(latest.payment_status) : '<span class="text-zinc-400">-</span>'}</td>
                    <td class="p-3 text-right whitespace-nowrap space-x-1">
                      ${waPhone ? `
                        <a href="https://wa.me/${waPhone}?text=${st.pendingCount > 0 ? reminderMsg : promoMsg}" target="_blank" rel="noopener"
                          class="inline-block px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold">
                          ${st.pendingCount > 0 ? 'WA Tagih' : 'WA Promo'}
                        </a>
                        ${resiMsg ? `<a href="https://wa.me/${waPhone}?text=${resiMsg}" target="_blank" rel="noopener" class="inline-block px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold">WA Resi</a>` : ''}
                      ` : '<span class="text-zinc-400">No WA kosong</span>'}
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Riwayat Interaksi -->
      <div class="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
        <div class="p-4 border-b border-zinc-100"><h3 class="text-sm font-bold text-neutral-950">Riwayat Interaksi &amp; Follow-up (${interactions.length})</h3></div>
        <div class="overflow-x-auto max-h-72">
          <table class="w-full text-xs text-left">
            <thead class="bg-zinc-50 text-zinc-500 sticky top-0">
              <tr>
                <th class="p-3">Tanggal</th>
                <th class="p-3">Pelanggan</th>
                <th class="p-3">Jenis</th>
                <th class="p-3">Catatan</th>
                <th class="p-3">Jadwal Follow-up</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-zinc-100">
              ${interactions.length === 0 ? `<tr><td colspan="5" class="p-5 text-center text-zinc-400">Belum ada log interaksi CRM.</td></tr>` : interactions.map((it) => `
                <tr>
                  <td class="p-3 text-zinc-500 whitespace-nowrap">${formatDate(it.created_at)}</td>
                  <td class="p-3 font-semibold text-neutral-900">${escapeHtml(it.customers?.full_name || '-')}</td>
                  <td class="p-3 capitalize font-medium text-blue-700">${escapeHtml(it.interaction_type.replace(/_/g, ' '))}</td>
                  <td class="p-3 text-zinc-700">${escapeHtml(it.notes)}</td>
                  <td class="p-3 text-zinc-500 whitespace-nowrap">${it.next_follow_up ? formatDate(it.next_follow_up) : '-'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('form-crm-log')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const { error } = await supabase.from('crm_interactions').insert({
        customer_id: fd.get('customer_id'),
        interaction_type: fd.get('interaction_type'),
        next_follow_up: fd.get('next_follow_up') || null,
        notes: fd.get('notes').trim(),
        created_by: currentProfile?.id || null,
      });
      if (error) return showToast(error.message, 'error');
      showToast('Log interaksi CRM tersimpan!', 'success');
      loadCRM(currentProfile);
    });

    document.querySelectorAll('.sel-crm-seg').forEach((sel) => {
      sel.addEventListener('change', async () => {
        const { error } = await supabase.from('customers').update({ segment: sel.value }).eq('id', sel.dataset.id);
        if (error) return showToast(error.message, 'error');
        showToast(`Segmen pelanggan diubah ke ${sel.value.toUpperCase()}`, 'success');
      });
    });
  } catch (err) {
    showToast(err.message || 'Gagal memuat CRM', 'error');
  }
}
