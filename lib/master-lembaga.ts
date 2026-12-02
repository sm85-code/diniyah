export const ORGANISATION_ROLES=["Penanggung Jawab","Pimpinan Lembaga","Kepala Madrasah","Sekretaris","Bendahara","Operator","Asatidz","Staf"] as const;
export const INSTITUTION_DOCUMENT_CATEGORIES=["Izin Operasional","SK Pendirian","Legalitas","Struktur Organisasi","Lainnya"] as const;
export const INSTITUTION_DOCUMENT_MIMES=["application/pdf","image/jpeg","image/png","image/webp"] as const;
export const AUTHENTICATED_SCHOOL_ROLES=["admin","kepala_madrasah","operator","bendahara","asatidz","wali"] as const;
/** Explicitly preserve complete identity numbers only for an authenticated school role. */
export function identityForAuthenticatedUser(row:Record<string,unknown>,role:string):Record<string,unknown>{
 if(!AUTHENTICATED_SCHOOL_ROLES.includes(role as typeof AUTHENTICATED_SCHOOL_ROLES[number]))throw new Error("AUTH_REQUIRED");
 const {foto_data,...rest}=row;
 return {...rest,foto_tersedia:Boolean(row.foto_tersedia||foto_data||row.foto_mime)};
}
