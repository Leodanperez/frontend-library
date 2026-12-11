export type Role = 'ADMIN' | 'LIBRARIAN' | 'STUDENT' | 'TEACHER' | 'STAFF';

export const STAFF_ROLES: Role[] = ['ADMIN', 'LIBRARIAN'];
export const MEMBER_ROLES: Role[] = ['STUDENT', 'TEACHER', 'STAFF'];

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Administrador',
  LIBRARIAN: 'Bibliotecario',
  STUDENT: 'Estudiante',
  TEACHER: 'Docente',
  STAFF: 'Personal administrativo',
};

export type AcademicStatus = 'ACTIVE' | 'ON_LEAVE' | 'GRADUATED' | 'WITHDRAWN';

export const ACADEMIC_STATUS_LABELS: Record<AcademicStatus, string> = {
  ACTIVE: 'Activo',
  ON_LEAVE: 'Licencia',
  GRADUATED: 'Egresado',
  WITHDRAWN: 'Retirado',
};

export interface Paginated<T> {
  data: T[];
  page: number;
  perPage: number;
  total: number;
  lastPage: number;
}

export interface SuccessResponse {
  statusCode: number;
  message: string;
  timestamp: string;
}

export interface Option {
  id: number;
  label: string;
}

export interface User {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  address: string | null;
  birthDate: string | null;
  role: Role;
  active: boolean;
  registrationDate: string;
  mustChangePassword: boolean;
  documentNumber: string | null;
  institutionalCode: string | null;
  careerId: number | null;
  careerName: string | null;
  facultyId: number | null;
  facultyName: string | null;
  semester: number | null;
  academicStatus: AcademicStatus | null;
}

export interface Author {
  id: number;
  firstName: string;
  lastName: string;
  pseudonym: string | null;
  birthDate: string | null;
  nationality: string | null;
  biography: string | null;
  email: string | null;
  active: boolean;
  bookCount: number;
}

export interface Category {
  id: number;
  name: string;
  description: string | null;
  active: boolean;
  bookCount: number;
}

export interface Publisher {
  id: number;
  name: string;
  country: string | null;
  foundedYear: number | null;
  website: string | null;
  active: boolean;
}

export interface Location {
  id: number;
  name: string;
  floor: number | null;
  capacity: number | null;
  description: string | null;
  active: boolean;
}

export interface Exam {
  id: number;
  subject: string;
  date: string;
  classroom: string;
  durationMinutes: number;
  active: boolean;
}

export interface Faculty {
  id: number;
  code: string;
  name: string;
  active: boolean;
}

export interface Career {
  id: number;
  code: string;
  name: string;
  facultyId: number;
  facultyName: string;
  durationSemesters: number | null;
  active: boolean;
}

export interface AuthorInfo {
  id: number;
  name: string;
}

export interface Book {
  id: number;
  title: string;
  isbn: string | null;
  description: string | null;
  publicationYear: number | null;
  pages: number | null;
  language: string | null;
  publisherId: number | null;
  publisher: string | null;
  coverUrl: string | null;
  authorId: number;
  authorName: string;
  authors: AuthorInfo[];
  categoryId: number;
  categoryName: string;
  active: boolean;
  /** Tiene edición digital (PDF). */
  digital: boolean;
  allowDownload: boolean;
  digitalFileName: string | null;
  digitalSizeBytes: number | null;
}

export type CopyStatus = 'AVAILABLE' | 'LOANED' | 'RESERVED' | 'LOST' | 'DAMAGED';
export type CopyCondition = 'NEW' | 'GOOD' | 'FAIR' | 'DAMAGED';

export const COPY_STATUS_LABELS: Record<CopyStatus, string> = {
  AVAILABLE: 'Disponible',
  LOANED: 'Prestado',
  RESERVED: 'Apartado',
  LOST: 'Perdido',
  DAMAGED: 'Dañado',
};

export const COPY_CONDITION_LABELS: Record<CopyCondition, string> = {
  NEW: 'Nuevo',
  GOOD: 'Bueno',
  FAIR: 'Regular',
  DAMAGED: 'Dañado',
};

export interface BookCopy {
  id: number;
  code: string;
  status: CopyStatus;
  condition: CopyCondition;
  acquisitionDate: string | null;
  price: number | null;
  locationId: number | null;
  location: string | null;
  bookId: number;
  bookTitle: string;
}

export interface CatalogBook {
  id: number;
  title: string;
  isbn: string | null;
  description: string | null;
  publicationYear: number | null;
  pages: number | null;
  language: string | null;
  publisher: string | null;
  coverUrl: string | null;
  authorFullName: string;
  category: string;
  available: boolean;
  digital: boolean;
}

export interface CopyInfo {
  id: number;
  code: string;
  status: CopyStatus;
  condition: CopyCondition;
  location: string | null;
  /** Disponible, pero otro usuario ya lo solicitó y espera aprobación. */
  requested: boolean;
  /** Ejemplar apartado (RESERVED) para el usuario que consulta: solo él puede pedirlo. */
  reservedForMe: boolean;
}

export interface BookDetail extends Omit<CatalogBook, 'available'> {
  availableCopies: number;
  available: boolean;
  /** Se puede leer en línea. */
  digital: boolean;
  /** Además de leerlo, se permite descargar el PDF. */
  allowDownload: boolean;
  /** El usuario que consulta ya tiene este libro solicitado o en préstamo. */
  requestedByMe: boolean;
  /** Reserva activa del usuario sobre este libro. */
  myReservationStatus: 'WAITING' | 'READY' | null;
  copies: CopyInfo[];
}

export type LoanStatus = 'REQUESTED' | 'PENDING' | 'OVERDUE' | 'RETURNED' | 'CANCELLED' | 'LOST';

export const LOAN_STATUS_LABELS: Record<LoanStatus, string> = {
  REQUESTED: 'Solicitado',
  PENDING: 'En préstamo',
  OVERDUE: 'Vencido',
  RETURNED: 'Devuelto',
  CANCELLED: 'Cancelado',
  LOST: 'Perdido',
};

export interface LoanSummary {
  id: number;
  status: LoanStatus;
  bookTitle: string;
  coverUrl: string | null;
  bookCopyCode: string;
  studentName: string;
  studentEmail: string;
  loanDate: string;
  dueDate: string;
  returnDate: string | null;
  renewalCount: number;
  observations: string | null;
}

export interface ActiveLoan {
  id: number;
  bookTitle: string;
  coverUrl: string | null;
  bookCopyCode: string;
  studentName: string;
  loanDate: string;
  dueDate: string;
  status: LoanStatus;
}

export interface LoanRequestItem {
  id: number;
  status: LoanStatus;
  bookTitle: string;
  authorFullName: string;
  coverUrl: string | null;
  availableCopies: number;
  bookCopyCode: string;
  bookCopyLocation: string | null;
  studentName: string;
  studentEmail: string;
  studentActiveLoans: number;
  studentOverdueLoans: number;
  loanDate: string;
  dueDate: string;
  observations: string | null;
}

export interface LoanRequestSummary {
  totalPending: number;
  approvedToday: number;
  rejectedToday: number;
  requests: Paginated<LoanRequestItem>;
}

export interface MyLoan {
  id: number;
  bookTitle: string;
  bookCopyCode: string;
  coverUrl: string | null;
  status: LoanStatus;
  loanDate: string;
  dueDate: string;
  returnDate: string | null;
  renewalCount: number | null;
  observations: string | null;
}

export interface MyLoanSummary {
  pendingRequests: number;
  activeLoans: number;
  renewalsAvailable: number;
  booksReadThisYear: number;
  requests: MyLoan[];
  active: MyLoan[];
}

export interface LoanPolicy {
  id: number;
  role: Role;
  loanDays: number;
  maxActiveLoans: number;
  maxRenewals: number;
  renewalDays: number;
  finePerDay: number;
  maxPendingFine: number;
}

export type FineType = 'OVERDUE' | 'LOST' | 'DAMAGED' | 'OTHER';
export type FineStatus = 'PENDING' | 'PAID' | 'WAIVED';

export const FINE_TYPE_LABELS: Record<FineType, string> = {
  OVERDUE: 'Atraso',
  LOST: 'Pérdida',
  DAMAGED: 'Daño',
  OTHER: 'Otro',
};

export const FINE_STATUS_LABELS: Record<FineStatus, string> = {
  PENDING: 'Pendiente',
  PAID: 'Pagada',
  WAIVED: 'Condonada',
};

export interface Fine {
  id: number;
  userId: number;
  userName: string;
  userEmail: string;
  loanId: number | null;
  bookTitle: string | null;
  type: FineType;
  amount: number;
  status: FineStatus;
  reason: string | null;
  issuedAt: string;
  paidAt: string | null;
  paymentMethod: string | null;
  paymentReference: string | null;
}

export type ReservationStatus = 'WAITING' | 'READY' | 'FULFILLED' | 'CANCELLED' | 'EXPIRED';

export const RESERVATION_STATUS_LABELS: Record<ReservationStatus, string> = {
  WAITING: 'En espera',
  READY: 'Lista para retirar',
  FULFILLED: 'Atendida',
  CANCELLED: 'Cancelada',
  EXPIRED: 'Vencida',
};

export interface Reservation {
  id: number;
  bookId: number;
  bookTitle: string;
  userId: number;
  userName: string;
  status: ReservationStatus;
  queuePosition: number | null;
  bookCopyId: number | null;
  copyCode: string | null;
  readyAt: string | null;
  expiresAt: string | null;
  createdAt: string;
}

export type NotificationType =
  | 'LOAN_APPROVED'
  | 'LOAN_DUE_SOON'
  | 'LOAN_OVERDUE'
  | 'RESERVATION_READY'
  | 'RESERVATION_EXPIRED'
  | 'FINE_ISSUED'
  | 'GENERAL';

export interface AppNotification {
  id: number;
  type: NotificationType;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

/** Evento en tiempo real: la notificación nueva y el total de no leídas del usuario. */
export interface NotificationEvent {
  notification: AppNotification;
  unread: number;
}

export interface AuditLog {
  id: number;
  actorId: number | null;
  actorEmail: string | null;
  actorRole: string | null;
  httpMethod: string;
  path: string;
  entityType: string | null;
  entityId: number | null;
  action: string | null;
  status: number;
  ipAddress: string | null;
  createdAt: string;
}

export interface Dashboard {
  activeUsers: number;
  activeBooks: number;
  totalCopies: number;
  copiesByStatus: Record<string, number>;
  activeLoans: number;
  overdueLoans: number;
  pendingRequests: number;
  loansLast30Days: number;
  waitingReservations: number;
  readyReservations: number;
  pendingFinesCount: number;
  pendingFinesAmount: number;
  digitalBooks: number;
  digitalReadsLast30Days: number;
}

export interface PeriodCount {
  period: string;
  loans: number;
}

export interface TopBook {
  bookId: number;
  title: string;
  loans: number;
}

export interface OverdueLoan {
  loanId: number;
  userId: number;
  userName: string;
  email: string;
  phone: string | null;
  bookTitle: string;
  copyCode: string;
  dueDate: string;
  daysOverdue: number;
}

export interface Inventory {
  totalCopies: number;
  byStatus: Record<string, number>;
  byLocation: Record<string, number>;
}

export interface FineBreakdown {
  type: FineType;
  status: FineStatus;
  count: number;
  amount: number;
}
export interface FineTotals {
  status: FineStatus;
  count: number;
  amount: number;
}

/** Estado de la edición digital de un libro (solo personal de biblioteca). */
export interface DigitalInfo {
  present: boolean;
  fileName: string | null;
  sizeBytes: number | null;
  allowDownload: boolean;
  uploadedAt: string | null;
  reads: number;
  downloads: number;
}

export interface TopDigital {
  bookId: number;
  title: string;
  reads: number;
  downloads: number;
}
