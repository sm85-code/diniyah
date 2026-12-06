/**
 * Who may open each page. Mirrors the API read rules so no menu, quick link or page
 * ends in a 403 for the role that sees it. Client-safe (no server imports).
 */
export type PageRole="admin"|"kepala_madrasah"|"operator"|"bendahara"|"asatidz"|"wali";
export const STAFF:PageRole[]=["admin","kepala_madrasah","operator"];
export const ACADEMICS:PageRole[]=["admin","kepala_madrasah","operator","bendahara","asatidz"];
export const LEARNING:PageRole[]=["admin","kepala_madrasah","operator","asatidz"];
export const MASTER_PAGE_ROLES:Record<string,PageRole[]>={
 santri:ACADEMICS,wali:ACADEMICS,asatidz:ACADEMICS,kelas:ACADEMICS,
 riwayat:STAFF,
 "jabatan-organisasi":STAFF,
};
export const AKADEMIK_PAGE_ROLES:Record<string,PageRole[]>={
 "tahun-ajaran":ACADEMICS,semester:ACADEMICS,"mata-pelajaran":ACADEMICS,
 kurikulum:LEARNING,"alokasi-mapel":ACADEMICS,jadwal:ACADEMICS,kalender:ACADEMICS,
};
export const JENJANG_PAGE_ROLES:PageRole[]=ACADEMICS;
/** Roles allowed to open a path (only the paths that appear in menus and quick links). */
export function pageRoles(href:string):PageRole[]|null{
 const path=href.split("?")[0];
 const m=path.match(/^\/master\/([^/]+)$/);if(m)return MASTER_PAGE_ROLES[m[1]]??null;
 const k=path.match(/^\/akademik\/([^/]+)$/);if(k)return AKADEMIK_PAGE_ROLES[k[1]]??null;
 if(path==="/pengaturan/jenjang")return JENJANG_PAGE_ROLES;
 return null;
}
export function canOpen(role:string|undefined,href:string):boolean{
 if(!role)return false;
 const roles=pageRoles(href);
 return roles?roles.includes(role as PageRole):true;
}
