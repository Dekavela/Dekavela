// src/data/help.ts
// The text of the dashboard help page, in English and Bahasa Indonesia.
// Edit text here, not in the page. **Double stars** make bold text (for button and page names).
// `perm` is the permission needed to SEE a guide ('' = every staff member).
// It only decides what is shown; the database still enforces what people may do.

export interface HelpText {
  title: string;
  summary: string;
  steps: string[];
  tips?: string[];
}

export interface HelpTopic {
  key: string;
  perm: string;
  en: HelpText;
  id: HelpText;
}

export interface HelpRole {
  key: 'user' | 'editor' | 'admin' | 'super_admin'; // the database value
  name: string;                                     // shown on screen, same in both languages
  en: string[];
  id: string[];
}

export const helpRoles: HelpRole[] = [
  {
    key: 'user',
    name: 'Member',
    en: [
      'Browse the whole website',
      'Like and share work',
      'Change their own name and profile photo',
      'No access to the dashboard',
    ],
    id: [
      'Menjelajahi seluruh situs',
      'Menyukai dan membagikan karya',
      'Mengubah nama dan foto profil sendiri',
      'Tidak punya akses ke dashboard',
    ],
  },
  {
    key: 'editor',
    name: 'Editor',
    en: [
      'Create and edit posts, events and products',
      'Submit work for review, or withdraw it',
      'Upload images',
      'Press Publish site',
      'See likes on their own posts',
    ],
    id: [
      'Membuat dan mengedit post, event, dan produk',
      'Mengajukan karya untuk di-review, atau menariknya kembali',
      'Mengunggah gambar',
      'Menekan Publish site',
      'Melihat like pada post miliknya sendiri',
    ],
  },
  {
    key: 'admin',
    name: 'Admin',
    en: [
      'Everything an Editor can do',
      'Approve, publish, schedule and delete content',
      'Manage categories, the media library and the About page',
      'See accounts and switch people between Member and Editor',
      'See likes on every post, and the Admin notifications',
    ],
    id: [
      'Semua yang bisa dilakukan Editor',
      'Menyetujui, memublikasikan, menjadwalkan, dan menghapus konten',
      'Mengelola kategori, media library, dan halaman About',
      'Melihat akun dan mengubah peran antara Member dan Editor',
      'Melihat like pada semua post, dan notifikasi Admin',
    ],
  },
  {
    key: 'super_admin',
    name: 'Owner',
    en: ['Everything an Admin can do', 'Give or remove the Admin and Owner roles', 'Read the activity log'],
    id: ['Semua yang bisa dilakukan Admin', 'Memberi atau mencabut peran Admin dan Owner', 'Membaca activity log'],
  },
];

export const helpTopics: HelpTopic[] = [
  {
    key: 'start',
    perm: '',
    en: {
      title: 'Finding your way around',
      summary: 'The admin area has a menu on the left. On phones it is a strip under the header.',
      steps: [
        'Open the **Dashboard** from the left rail, or from the middle icon of the bottom bar on a phone.',
        'Use the admin menu to jump between sections. You only see the sections your role allows.',
        '**Needs attention** on the Dashboard lists rebuild problems, items waiting for review, scheduled items, new accounts and your drafts. Click a row to open it.',
        '**My permissions** at the bottom of the Dashboard shows exactly what you can do.',
      ],
      tips: ['Hover over a permission to see its technical name.'],
    },
    id: {
      title: 'Mengenal area admin',
      summary: 'Area admin punya menu di sebelah kiri. Di ponsel, menu itu berupa strip di bawah header.',
      steps: [
        'Buka **Dashboard** dari rail di sisi kiri, atau dari ikon tengah pada bilah bawah di ponsel.',
        'Gunakan menu admin untuk berpindah bagian. Anda hanya melihat bagian yang diizinkan oleh peran Anda.',
        '**Needs attention** di Dashboard menampilkan masalah build, item yang menunggu review, item terjadwal, akun baru, dan draft Anda. Klik satu baris untuk membukanya.',
        '**My permissions** di bagian bawah Dashboard menunjukkan apa saja yang bisa Anda lakukan.',
      ],
      tips: ['Arahkan kursor ke sebuah izin untuk melihat nama teknisnya.'],
    },
  },
  {
    key: 'post',
    perm: 'posts.create',
    en: {
      title: 'Creating a post',
      summary: 'A post is a piece of creative work in the gallery.',
      steps: [
        'Open **Posts** and press **New post**, or use **+ New post** in the menu.',
        'Press **Choose image**. The site makes a display version and a thumbnail by itself. Add an image description (alt text) for people who cannot see the picture.',
        'Enter the title. The web address is made from it and **cannot be changed after the first save**.',
        'Choose a category, and the event it was made for (optional). Add the author, the date (Jakarta time) and up to 10 tags separated by commas.',
        'Write the description. Leave a blank line between paragraphs. You can attach a full-resolution file (JPG, PNG or WebP, up to 5 MB) as a download.',
        'Press **Save draft**. When it is ready, press **Submit for review** (Editors) or **Publish** (Admins and Owners).',
      ],
      tips: [
        'A draft is never public.',
        'Published posts appear on the website after the next rebuild. See “Publishing the website”.',
      ],
    },
    id: {
      title: 'Membuat post',
      summary: 'Post adalah satu karya kreatif di galeri.',
      steps: [
        'Buka **Posts** dan tekan **New post**, atau gunakan **+ New post** di menu.',
        'Tekan **Choose image**. Situs otomatis membuat versi tampilan dan thumbnail. Tambahkan deskripsi gambar (alt text) untuk orang yang tidak dapat melihat gambarnya.',
        'Isi judul. Alamat web dibuat dari judul dan **tidak bisa diubah setelah simpan pertama**.',
        'Pilih kategori, dan event yang menjadi tujuan karya ini (opsional). Isi nama pembuat, tanggal (waktu Jakarta), dan maksimal 10 tag yang dipisahkan koma.',
        'Tulis deskripsi. Beri satu baris kosong di antara paragraf. Anda bisa melampirkan file resolusi penuh (JPG, PNG, atau WebP, maksimal 5 MB) sebagai unduhan.',
        'Tekan **Save draft**. Jika sudah siap, tekan **Submit for review** (Editor) atau **Publish** (Admin dan Owner).',
      ],
      tips: [
        'Draft tidak pernah tampil di publik.',
        'Post yang dipublikasikan tampil di situs setelah rebuild berikutnya. Lihat “Memublikasikan situs”.',
      ],
    },
  },
  {
    key: 'event',
    perm: 'events.create',
    en: {
      title: 'Creating an event',
      summary: 'Every event gets its own page, and moves into the archive by itself after it ends.',
      steps: [
        'Open **Events** and press **New event**.',
        'Add a cover image. Wide images (about 16:9) fit best. Tall images are cropped.',
        'Enter the title, a one-sentence summary, the location, and the start and end time in Jakarta time (WIB). If you leave the end empty, the event ends at the end of its start day.',
        'Add the organizers separated by commas. If the event has a programme, add schedule rows (a time and what happens).',
        'Write the description, then save it as a draft and submit it for review.',
      ],
      tips: [
        'The status Upcoming, Ongoing or Completed is worked out from the dates. You never set it by hand. The line under the end time shows what visitors will see.',
        'Events always need an Admin or Owner to approve them. They never publish by themselves.',
      ],
    },
    id: {
      title: 'Membuat event',
      summary: 'Setiap event punya halaman sendiri, dan pindah ke arsip secara otomatis setelah selesai.',
      steps: [
        'Buka **Events** dan tekan **New event**.',
        'Tambahkan gambar sampul. Gambar lebar (sekitar 16:9) paling pas. Gambar tinggi akan terpotong.',
        'Isi judul, ringkasan satu kalimat, lokasi, serta waktu mulai dan selesai dalam waktu Jakarta (WIB). Jika waktu selesai dikosongkan, event berakhir di akhir hari mulainya.',
        'Tambahkan penyelenggara yang dipisahkan koma. Jika event punya rangkaian acara, tambahkan baris jadwal (jam dan kegiatannya).',
        'Tulis deskripsi, lalu simpan sebagai draft dan ajukan untuk di-review.',
      ],
      tips: [
        'Status Upcoming, Ongoing, atau Completed dihitung dari tanggalnya. Anda tidak perlu mengaturnya. Baris di bawah waktu selesai menunjukkan apa yang akan dilihat pengunjung.',
        'Event selalu perlu disetujui Admin atau Owner. Event tidak pernah terbit sendiri.',
      ],
    },
  },
  {
    key: 'product',
    perm: 'products.create',
    en: {
      title: 'Adding a product',
      summary: 'The marketplace is a catalogue. Buyers message you to order.',
      steps: [
        'Open **Marketplace** and press **New product**.',
        'Add up to 5 images. Use the arrows to change the order. The first image is the main picture.',
        'Enter the name, category, price in whole rupiah (leave it empty to show “Ask for price”) and availability.',
        'Choose how people order: WhatsApp (the number with country code; 0812… becomes 62812… automatically), Instagram (the username), email, or another link. “Use the site default” uses the contact set for the whole site.',
        'Tick **Show on the homepage** to feature the product. Save it, then submit it for review.',
      ],
      tips: ['There is no online payment. Buyers message you, and you agree on payment and delivery together.'],
    },
    id: {
      title: 'Menambah produk',
      summary: 'Marketplace adalah katalog. Pembeli mengirim pesan kepada Anda untuk memesan.',
      steps: [
        'Buka **Marketplace** dan tekan **New product**.',
        'Tambahkan hingga 5 gambar. Gunakan tanda panah untuk mengubah urutan. Gambar pertama adalah gambar utama.',
        'Isi nama, kategori, harga dalam rupiah utuh (kosongkan untuk menampilkan “Ask for price”), dan ketersediaan.',
        'Pilih cara pemesanan: WhatsApp (nomor dengan kode negara; 0812… otomatis menjadi 62812…), Instagram (username), email, atau tautan lain. “Use the site default” memakai kontak yang diatur untuk seluruh situs.',
        'Centang **Show on the homepage** untuk menampilkan produk di beranda. Simpan, lalu ajukan untuk di-review.',
      ],
      tips: ['Tidak ada pembayaran online. Pembeli mengirim pesan, lalu Anda menyepakati pembayaran dan pengiriman bersama.'],
    },
  },
  {
    key: 'review',
    perm: 'posts.edit',
    en: {
      title: 'How review works',
      summary: 'Editors cannot publish directly. Their work is checked first.',
      steps: [
        'An Editor presses **Submit for review**. The item becomes **In review**.',
        'An Admin or Owner approves it on the **Review** page. They can also **Send back** with a note. The item returns to Draft and the note is shown to the author.',
        '**Posts and products** publish by themselves if nobody reviews them within **20 minutes**. **Events** never do: they wait for an Admin.',
        'Editing an item that is waiting does not restart the timer. An Editor can press **Withdraw** to take it back.',
      ],
      tips: ['When an item goes live automatically, Admins and Owners see it in the notifications (Admin tab).'],
    },
    id: {
      title: 'Cara kerja review',
      summary: 'Editor tidak bisa langsung memublikasikan. Karya mereka diperiksa lebih dulu.',
      steps: [
        'Editor menekan **Submit for review**. Item berstatus **In review**.',
        'Admin atau Owner menyetujuinya di halaman **Review**. Mereka juga bisa **Send back** dengan catatan. Item kembali ke Draft dan catatannya ditampilkan kepada pembuatnya.',
        '**Post dan produk** terbit sendiri jika tidak ada yang me-review dalam **20 menit**. **Event** tidak pernah terbit sendiri: event menunggu Admin.',
        'Mengedit item yang sedang menunggu tidak mengulang penghitung waktu. Editor bisa menekan **Withdraw** untuk menariknya kembali.',
      ],
      tips: ['Saat sebuah item terbit otomatis, Admin dan Owner melihatnya di notifikasi (tab Admin).'],
    },
  },
  {
    key: 'review-admin',
    perm: 'posts.publish',
    en: {
      title: 'Reviewing submissions',
      summary: 'For Admins and Owners.',
      steps: [
        'Open **Review** in the menu. The list shows who submitted what, and when it will publish automatically.',
        'Click a title to read or edit it first.',
        'Press **Approve & publish**, or **Send back** and write what should change (up to 300 characters).',
        'New submissions also appear in the bell (Admin tab) with a red dot.',
      ],
      tips: ['Approving works in the database at once. Visitors see it after the next rebuild.'],
    },
    id: {
      title: 'Me-review pengajuan',
      summary: 'Untuk Admin dan Owner.',
      steps: [
        'Buka **Review** di menu. Daftar menunjukkan siapa mengajukan apa, dan kapan item itu akan terbit otomatis.',
        'Klik judul untuk membaca atau mengeditnya lebih dulu.',
        'Tekan **Approve & publish**, atau **Send back** dan tulis apa yang perlu diubah (maksimal 300 karakter).',
        'Pengajuan baru juga muncul di lonceng (tab Admin) dengan titik merah.',
      ],
      tips: ['Persetujuan langsung berlaku di database. Pengunjung melihatnya setelah rebuild berikutnya.'],
    },
  },
  {
    key: 'schedule',
    perm: 'posts.publish',
    en: {
      title: 'Scheduling a publish time',
      summary: 'Choose a date and time, and the item goes live by itself. For Admins and Owners.',
      steps: [
        'Open a draft, or an item that is in review.',
        'Under **Publish automatically at**, pick the date and time (Jakarta time). It must be at least a minute in the future.',
        'Press **Schedule**. The status becomes **Scheduled**.',
        'At that time the database publishes it, within about a minute. The website follows within roughly 15 minutes.',
        'To change your mind, press **Cancel schedule** (it returns to draft) or **Publish now**.',
      ],
      tips: [
        'Scheduled items are listed under Needs attention on the Dashboard, and under the Scheduled filter in All content.',
        'Editors cannot schedule.',
      ],
    },
    id: {
      title: 'Menjadwalkan waktu terbit',
      summary: 'Pilih tanggal dan jam, lalu item terbit sendiri. Untuk Admin dan Owner.',
      steps: [
        'Buka sebuah draft, atau item yang sedang di-review.',
        'Di bawah **Publish automatically at**, pilih tanggal dan jam (waktu Jakarta). Waktunya harus paling sedikit satu menit ke depan.',
        'Tekan **Schedule**. Statusnya menjadi **Scheduled**.',
        'Pada waktu itu database memublikasikannya, dalam sekitar satu menit. Situs menyusul dalam kira-kira 15 menit.',
        'Untuk membatalkan, tekan **Cancel schedule** (kembali ke draft) atau **Publish now**.',
      ],
      tips: [
        'Item terjadwal tercantum di Needs attention pada Dashboard, dan di filter Scheduled pada All content.',
        'Editor tidak bisa menjadwalkan.',
      ],
    },
  },
  {
    key: 'rebuild',
    perm: 'site.publish',
    en: {
      title: 'Publishing the website',
      summary: 'Saving changes the database. The public website is rebuilt separately.',
      steps: [
        'After you publish or edit something, the public website does not change at once.',
        'The site checks for changes **every 15 minutes** and rebuilds only when something changed. It also rebuilds every night at midnight (WIB).',
        'To see your change sooner, press **Publish site** on the Dashboard. The rebuild takes about 1 to 2 minutes, and the Dashboard shows its progress.',
        'You can press it again after a minute, and up to ten times an hour.',
      ],
      tips: [
        'If a rebuild fails, people who can publish the site see a red line under Needs attention. Ask the site owner to check GitHub Actions.',
      ],
    },
    id: {
      title: 'Memublikasikan situs',
      summary: 'Menyimpan mengubah database. Situs publik dibangun ulang secara terpisah.',
      steps: [
        'Setelah Anda memublikasikan atau mengedit sesuatu, situs publik tidak langsung berubah.',
        'Situs memeriksa perubahan **setiap 15 menit** dan hanya membangun ulang jika ada yang berubah. Situs juga dibangun ulang setiap malam pukul 00.00 WIB.',
        'Agar perubahan terlihat lebih cepat, tekan **Publish site** di Dashboard. Rebuild memakan waktu sekitar 1 sampai 2 menit, dan Dashboard menampilkan progresnya.',
        'Anda bisa menekannya lagi setelah satu menit, maksimal sepuluh kali per jam.',
      ],
      tips: [
        'Jika rebuild gagal, orang yang bisa memublikasikan situs melihat baris merah di Needs attention. Minta pemilik situs memeriksa GitHub Actions.',
      ],
    },
  },
  {
    key: 'content',
    perm: 'posts.edit',
    en: {
      title: 'All content and bulk actions',
      summary: 'Posts, events and products in one list.',
      steps: [
        'Open **All content**.',
        'Filter by type or status, tick **Only my work**, or search by title.',
        'Tick several rows, or **Select all on this page**. A bar appears at the bottom.',
        'Choose an action: **Submit for review**, **Publish**, **Move to draft** or **Delete**. Actions your role cannot use are hidden.',
      ],
      tips: [
        'Deleting also removes the likes. The image files stay until you clean them up in the Media library.',
        'Items that are already in the chosen state are skipped.',
      ],
    },
    id: {
      title: 'Semua konten dan aksi massal',
      summary: 'Post, event, dan produk dalam satu daftar.',
      steps: [
        'Buka **All content**.',
        'Filter berdasarkan jenis atau status, centang **Only my work**, atau cari berdasarkan judul.',
        'Centang beberapa baris, atau **Select all on this page**. Sebuah bilah muncul di bagian bawah.',
        'Pilih aksi: **Submit for review**, **Publish**, **Move to draft**, atau **Delete**. Aksi yang tidak bisa dipakai oleh peran Anda disembunyikan.',
      ],
      tips: [
        'Menghapus juga menghapus like-nya. File gambar tetap ada sampai Anda membersihkannya di Media library.',
        'Item yang sudah berada pada status yang dipilih akan dilewati.',
      ],
    },
  },
  {
    key: 'categories',
    perm: 'categories.manage',
    en: {
      title: 'Managing categories',
      summary: 'Categories organize the gallery.',
      steps: [
        'Open **Categories**.',
        'To add one, enter a name. The web address is made from it and cannot be changed later.',
        'To change a name, a description or the order number, edit the row and press **Save**.',
        'A category that still has posts cannot be deleted. Move or delete those posts first.',
      ],
      tips: ['Tags need no setup. Type them into a post and they appear by themselves.'],
    },
    id: {
      title: 'Mengelola kategori',
      summary: 'Kategori mengatur isi galeri.',
      steps: [
        'Buka **Categories**.',
        'Untuk menambah, isi nama. Alamat web dibuat dari nama dan tidak bisa diubah nanti.',
        'Untuk mengubah nama, deskripsi, atau nomor urutan, edit barisnya lalu tekan **Save**.',
        'Kategori yang masih punya post tidak bisa dihapus. Pindahkan atau hapus post tersebut lebih dulu.',
      ],
      tips: ['Tag tidak perlu disiapkan. Ketik saja di dalam post dan tag muncul dengan sendirinya.'],
    },
  },
  {
    key: 'media',
    perm: 'media.manage',
    en: {
      title: 'Cleaning up the media library',
      summary: 'Every uploaded image, and what uses it.',
      steps: [
        'Open **Media**. Each file says what uses it, for example “Used in Post: Hari Guru”.',
        'Choose **Unused** to list files that nothing uses, for example after a post was deleted or an image was replaced.',
        'Press **Select deletable on this page**, check the selection, then press **Delete selected**.',
      ],
      tips: [
        'A file must be more than an hour old before it can be deleted. This protects images that someone is uploading right now.',
        'Deleting is permanent.',
      ],
    },
    id: {
      title: 'Membersihkan media library',
      summary: 'Semua gambar yang diunggah, dan apa yang memakainya.',
      steps: [
        'Buka **Media**. Setiap file menyebutkan apa yang memakainya, misalnya “Used in Post: Hari Guru”.',
        'Pilih **Unused** untuk menampilkan file yang tidak dipakai apa pun, misalnya setelah post dihapus atau gambar diganti.',
        'Tekan **Select deletable on this page**, periksa pilihannya, lalu tekan **Delete selected**.',
      ],
      tips: [
        'File harus berumur lebih dari satu jam sebelum bisa dihapus. Ini melindungi gambar yang sedang diunggah seseorang.',
        'Penghapusan bersifat permanen.',
      ],
    },
  },
  {
    key: 'org',
    perm: 'org.manage',
    en: {
      title: 'Editing the About page',
      summary: 'The organization text, divisions, story and members.',
      steps: [
        'Open **Organization**. **Details** holds the name, school, introduction, vision and mission (one mission per line).',
        '**Divisions** and **Our story** are lists. Edit a row and press **Save**, or add a new one. The Order number decides the position, smallest first.',
        'Open **Members** to manage people term by term. Add a name, role, division and a photo. The photo editor crops it to a square.',
        'Members without a division appear as the core board.',
      ],
      tips: [
        'A division that has members, in any term, cannot be deleted.',
        'Changes reach the public website after the next rebuild.',
      ],
    },
    id: {
      title: 'Mengedit halaman About',
      summary: 'Teks organisasi, divisi, cerita, dan anggota.',
      steps: [
        'Buka **Organization**. **Details** berisi nama, sekolah, pengantar, visi, dan misi (satu misi per baris).',
        '**Divisions** dan **Our story** berupa daftar. Edit satu baris lalu tekan **Save**, atau tambahkan yang baru. Nomor Order menentukan posisi, dari yang terkecil.',
        'Buka **Members** untuk mengelola anggota per periode. Tambahkan nama, jabatan, divisi, dan foto. Editor foto memotongnya menjadi persegi.',
        'Anggota tanpa divisi tampil sebagai pengurus inti.',
      ],
      tips: [
        'Divisi yang memiliki anggota, pada periode mana pun, tidak bisa dihapus.',
        'Perubahan sampai ke situs publik setelah rebuild berikutnya.',
      ],
    },
  },
  {
    key: 'term',
    perm: 'org.manage',
    en: {
      title: 'Starting a new term',
      summary: 'Hand the organization to the next generation without losing the old board.',
      steps: [
        'Make sure the current board is correct first, because it becomes the archived board.',
        'Open **Organization**, then **New term**. Enter the new term name (for example 2027/2028) and choose whether to copy the current board.',
        'Press **Start new term** and confirm. The old board stays in the database and appears on the About page under **Previous boards**.',
        'Open **Members** and edit the new board: change roles, remove people who left and add new ones.',
        'Open **Users** and lower the roles of people who left. Accounts are not linked to board members.',
        'Press **Publish site** on the Dashboard so the About page updates.',
      ],
      tips: ['The new term name must not exist yet.'],
    },
    id: {
      title: 'Memulai periode baru',
      summary: 'Serahkan organisasi kepada generasi berikutnya tanpa kehilangan pengurus lama.',
      steps: [
        'Pastikan dulu susunan pengurus saat ini sudah benar, karena itu akan menjadi arsip pengurus.',
        'Buka **Organization**, lalu **New term**. Isi nama periode baru (misalnya 2027/2028) dan pilih apakah susunan pengurus saat ini disalin.',
        'Tekan **Start new term** dan konfirmasi. Pengurus lama tetap ada di database dan tampil di halaman About pada bagian **Previous boards**.',
        'Buka **Members** dan edit pengurus baru: ubah jabatan, hapus yang sudah keluar, dan tambahkan yang baru.',
        'Buka **Users** dan turunkan peran orang yang sudah keluar. Akun tidak terhubung dengan anggota pengurus.',
        'Tekan **Publish site** di Dashboard agar halaman About diperbarui.',
      ],
      tips: ['Nama periode baru tidak boleh sama dengan yang sudah ada.'],
    },
  },
  {
    key: 'users',
    perm: 'users.view',
    en: {
      title: 'Managing accounts and roles',
      summary: 'Who can do what on the website.',
      steps: [
        'Everyone who registers starts as a **Member**. Open **Users** to see all accounts, and search by name or email.',
        'Choose a role in the dropdown and press **Save**.',
        'Admins can switch people between Member and Editor. Only the **Owner** can give or remove Admin and Owner.',
        'You cannot change your own role.',
      ],
      tips: ['Give people the lowest role that lets them do their job. The role overview at the top of this page explains each one.'],
    },
    id: {
      title: 'Mengelola akun dan peran',
      summary: 'Siapa yang boleh melakukan apa di situs.',
      steps: [
        'Setiap orang yang mendaftar dimulai sebagai **Member**. Buka **Users** untuk melihat semua akun, dan cari berdasarkan nama atau email.',
        'Pilih peran di dropdown dan tekan **Save**.',
        'Admin bisa mengubah orang antara Member dan Editor. Hanya **Owner** yang bisa memberi atau mencabut Admin dan Owner.',
        'Anda tidak bisa mengubah peran Anda sendiri.',
      ],
      tips: ['Berikan peran terendah yang cukup untuk pekerjaan seseorang. Ringkasan peran di bagian atas halaman ini menjelaskan masing-masing.'],
    },
  },
  {
    key: 'activity',
    perm: 'audit.view',
    en: {
      title: 'Reading the activity log',
      summary: 'Who did what. For the Owner.',
      steps: [
        'Open **Activity**.',
        'Filter by **Content** (submitting, approving, publishing, scheduling), **Roles**, or **Website** (rebuilds and new terms).',
        'Click a content entry to open that item.',
      ],
      tips: ['Entries written by the system, such as automatic and scheduled publishing, have no person’s name.'],
    },
    id: {
      title: 'Membaca activity log',
      summary: 'Siapa melakukan apa. Untuk Owner.',
      steps: [
        'Buka **Activity**.',
        'Filter berdasarkan **Content** (mengajukan, menyetujui, memublikasikan, menjadwalkan), **Roles**, atau **Website** (rebuild dan periode baru).',
        'Klik entri konten untuk membuka item tersebut.',
      ],
      tips: ['Entri yang ditulis oleh sistem, seperti penerbitan otomatis dan terjadwal, tidak punya nama orang.'],
    },
  },

    {
    key: 'comments',
    perm: 'comments.moderate',
    en: {
      title: 'Moderating comments',
      summary: 'Visitors who are signed in can comment on posts and events. For Admins and Owners.',
      steps: [
        'Open **Comments**. The list shows every comment, newest first, with the post or event it belongs to.',
        'Press **Delete** to remove a comment for everyone. The deletion is written to the activity log.',
        'Press **Block commenter** to stop a person from writing more comments. They can still read. Blocked people are listed at the bottom, where you can **Unblock** them.',
        'Everyone can delete their own comments. Authors see new comments in the bell (**Likes & comments** tab).',
      ],
      tips: [
        'You cannot block yourself or anyone with the same or a higher role.',
        'Deleting a post or event also deletes its comments.',
        'Each account may post 20 comments per hour, with a 10-second pause between comments.',
      ],
    },
    id: {
      title: 'Memoderasi komentar',
      summary: 'Pengunjung yang sudah login dapat berkomentar pada post dan event. Untuk Admin dan Owner.',
      steps: [
        'Buka **Comments**. Daftar menampilkan semua komentar, terbaru lebih dulu, beserta post atau event-nya.',
        'Tekan **Delete** untuk menghapus komentar bagi semua orang. Penghapusan dicatat di activity log.',
        'Tekan **Block commenter** untuk menghentikan seseorang menulis komentar lagi. Mereka tetap bisa membaca. Orang yang diblokir tercantum di bagian bawah, tempat Anda bisa **Unblock**.',
        'Setiap orang bisa menghapus komentarnya sendiri. Pembuat konten melihat komentar baru di lonceng (tab **Likes & comments**).',
      ],
      tips: [
        'Anda tidak bisa memblokir diri sendiri atau orang dengan peran yang sama atau lebih tinggi.',
        'Menghapus post atau event juga menghapus komentarnya.',
        'Setiap akun maksimal 20 komentar per jam, dengan jeda 10 detik di antara komentar.',
      ],
    },
  },

    {
    key: 'mobile',
    perm: '',
    en: {
      title: 'Using the dashboard on a phone',
      summary: 'Staff get a + button on every page, so nothing is more than one tap away.',
      steps: [
        'Tap the **+** button on the left, above the bottom bar.',
        '**Create** starts a new post, event or product. You only see what your role allows.',
        '**Needs you** shows how many items wait for review, and **Publish site** rebuilds the website in one tap.',
        '**Go to** lists every admin section. There is no sideways menu to swipe.',
        'Close the sheet by tapping outside it, tapping ✕, or dragging the handle at the top downwards.',
      ],
      tips: ['The + button is hidden on the editor pages, so it never covers what you are typing.'],
    },
    id: {
      title: 'Memakai dashboard di ponsel',
      summary: 'Staf mendapat tombol + di setiap halaman, jadi semuanya hanya berjarak satu ketukan.',
      steps: [
        'Ketuk tombol **+** di sebelah kiri, di atas bilah bawah.',
        '**Create** memulai post, event, atau produk baru. Anda hanya melihat yang diizinkan oleh peran Anda.',
        '**Needs you** menunjukkan berapa item yang menunggu review, dan **Publish site** membangun ulang situs dengan satu ketukan.',
        '**Go to** mencantumkan semua bagian admin. Tidak ada menu samping yang harus digeser.',
        'Tutup sheet dengan mengetuk di luarnya, mengetuk ✕, atau menarik pegangan di bagian atas ke bawah.',
      ],
      tips: ['Tombol + disembunyikan di halaman editor, agar tidak menutupi yang sedang Anda ketik.'],
    },
  },
  
  {
    key: 'notifications',
    perm: '',
    en: {
      title: 'Notifications',
      summary: 'The bell tells you what is new.',
      steps: [
        'The bell is in the left rail on desktop, and next to the menu button on phones. A red dot means something is new.',
        'The tabs: **News** (new posts and events), **Likes & comments** (who liked or commented on your posts and events, grouped; open a like group to see everyone), **Admin** (new registrations, items waiting for review and automatic publishes; Admins and Owners only), and **Website update** (recent changes to the site).',
        'Opening the panel marks everything as read. New rows stay highlighted until you close it.',
      ],
      tips: [
        'Visitors who were not signed in appear as “Someone”.',
        'Editors see likes on their own posts. Admins and Owners see likes on every post.',
      ],
    },
    id: {
      title: 'Notifikasi',
      summary: 'Lonceng memberi tahu Anda apa yang baru.',
      steps: [
        'Lonceng ada di rail kiri pada desktop, dan di samping tombol menu pada ponsel. Titik merah berarti ada yang baru.',
        'Tab-tabnya: **News** (post dan event baru), **Likes & comments** (siapa yang menyukai atau berkomentar pada post dan event Anda, dikelompokkan; buka satu kelompok like untuk melihat semuanya), **Admin** (pendaftaran baru, item yang menunggu review, dan penerbitan otomatis; hanya untuk Admin dan Owner), serta **Website update** (perubahan terbaru pada situs).',
        'Membuka panel menandai semuanya sebagai sudah dibaca. Baris yang baru tetap disorot sampai panel ditutup.',
      ],
      tips: [
        'Pengunjung yang tidak login tampil sebagai “Someone”.',
        'Editor melihat like pada post miliknya. Admin dan Owner melihat like pada semua post.',
      ],
    },
  },
  {
    key: 'trouble',
    perm: '',
    en: {
      title: 'When something does not work',
      summary: 'The most common questions.',
      steps: [
        '**I saved, but the website did not change.** The website rebuilds at most every 15 minutes. Press **Publish site** on the Dashboard to do it now.',
        '**I cannot see a Publish button.** Editors submit for review. Only Admins and Owners publish.',
        '**It says I do not have permission.** Your role does not allow that action. Ask an Admin or the Owner.',
        '**A page says I have no access.** Sign in again. Your role may also have changed.',
        '**My image was refused.** Use a JPG, PNG or WebP image under 25 MB.',
        '**I cannot change a web address.** It is permanent, because it is part of public links and likes. Create a new item if you really need another address.',
      ],
    },
    id: {
      title: 'Jika ada yang tidak berfungsi',
      summary: 'Pertanyaan yang paling sering muncul.',
      steps: [
        '**Saya sudah menyimpan, tapi situs tidak berubah.** Situs dibangun ulang paling lama setiap 15 menit. Tekan **Publish site** di Dashboard untuk melakukannya sekarang.',
        '**Saya tidak melihat tombol Publish.** Editor mengajukan untuk di-review. Hanya Admin dan Owner yang memublikasikan.',
        '**Muncul pesan bahwa saya tidak punya izin.** Peran Anda tidak mengizinkan aksi itu. Tanyakan kepada Admin atau Owner.',
        '**Sebuah halaman menyatakan saya tidak punya akses.** Login ulang. Bisa juga peran Anda sudah berubah.',
        '**Gambar saya ditolak.** Gunakan gambar JPG, PNG, atau WebP di bawah 25 MB.',
        '**Saya tidak bisa mengubah alamat web.** Alamat web bersifat permanen, karena menjadi bagian dari tautan publik dan like. Buat item baru jika Anda benar-benar perlu alamat lain.',
      ],
    },
  },
];