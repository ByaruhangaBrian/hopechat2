export interface Profile {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  avatar_url?: string;
  role: string;
  business_id?: string;
  is_superadmin?: boolean;
  created_at: string;
}

export interface Contact {
  id: string;
  user_id: string;
  phone: string;
  name?: string;
  email?: string;
  company?: string;
  avatar_url?: string;
  created_at: string;
  updated_at: string;
}

export interface Tag {
  id: string;
  user_id: string;
  name: string;
  color: string;
  created_at: string;
}

export interface ContactTag {
  id: string;
  contact_id: string;
  tag_id: string;
}

export interface CustomField {
  id: string;
  user_id: string;
  field_name: string;
  field_type: string;
  field_options?: Record<string, unknown>;
  created_at: string;
}

export interface ContactCustomValue {
  id: string;
  contact_id: string;
  custom_field_id: string;
  value?: string;
}

export interface ContactNote {
  id: string;
  contact_id: string;
  user_id: string;
  note_text: string;
  created_at: string;
}

export type ConversationStatus = 'open' | 'pending' | 'closed';

export interface Conversation {
  id: string;
  user_id: string;
  contact_id: string;
  status: ConversationStatus;
  assigned_agent_id?: string;
  ai_enabled?: boolean;
  human_takeover?: boolean;
  /** True while the AI has handed this conversation to a human. */
  escalated?: boolean;
  /** True while the conversation is paused (no AI, no automations). */
  paused?: boolean;
  /** User currently assigned to handle the conversation. */
  assigned_to?: string;
  last_message_text?: string;
  last_message_at?: string;
  unread_count: number;
  created_at: string;
  updated_at: string;
  contact?: Contact;
}

export type SenderType = 'customer' | 'agent' | 'bot';
export type ContentType = 'text' | 'image' | 'document' | 'audio' | 'video' | 'location' | 'template';
export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'read' | 'failed';

export interface Message {
  id: string;
  conversation_id: string;
  sender_type: SenderType;
  sender_id?: string;
  content_type: ContentType;
  content_text?: string;
  media_url?: string;
  template_name?: string;
  message_id?: string;
  status: MessageStatus;
  created_at: string;
  reply_to_message_id?: string;
}

export type ReactionActor = 'customer' | 'agent';

export interface MessageReaction {
  id: string;
  message_id: string;
  conversation_id: string;
  actor_type: ReactionActor;
  actor_id?: string;
  emoji: string;
  created_at: string;
}

export interface WhatsAppConfig {
  id: string;
  user_id: string;
  phone_number_id: string;
  waba_id?: string;
  access_token: string;
  verify_token?: string;
  status: 'connected' | 'disconnected';
  connected_at?: string;
}

export interface MessageTemplate {
  id: string;
  user_id: string;
  name: string;
  category: 'Marketing' | 'Utility' | 'Authentication';
  language?: string;
  header_type?: 'text' | 'image' | 'video' | 'document';
  header_content?: string;
  body_text: string;
  footer_text?: string;
  buttons?: Record<string, unknown>[];
  status?: 'Draft' | 'Pending' | 'Approved' | 'Rejected';
  /** Plain-language reason Meta rejected it (migration 074). */
  rejected_reason?: string | null;
  created_at: string;
}

export interface Pipeline {
  id: string;
  user_id: string;
  name: string;
  created_at: string;
}

export interface PipelineStage {
  id: string;
  pipeline_id: string;
  name: string;
  position: number;
  color: string;
  created_at: string;
}

export type DealStatus = 'open' | 'won' | 'lost';

export interface Deal {
  id: string;
  user_id: string;
  pipeline_id: string;
  stage_id: string;
  /**
   * Nullable after migration 004 — becomes NULL when the referenced
   * contact is deleted (ON DELETE SET NULL). History preserved.
   */
  contact_id: string | null;
  conversation_id?: string;
  assigned_to?: string;
  title: string;
  value: number;
  currency?: string;
  notes?: string;
  expected_close_date?: string;
  status?: DealStatus;
  created_at: string;
  updated_at?: string;
  contact?: Contact;
  stage?: PipelineStage;
  assignee?: Profile;
}

export type BroadcastStatus = 'draft' | 'scheduled' | 'sending' | 'sent' | 'failed';
export type RecipientStatus = 'pending' | 'sent' | 'delivered' | 'read' | 'replied' | 'failed';

export interface Broadcast {
  id: string;
  user_id: string;
  name: string;
  template_name: string;
  template_language: string;
  template_variables?: Record<string, unknown>;
  audience_filter?: Record<string, unknown>;
  scheduled_at?: string;
  status: BroadcastStatus;
  total_recipients: number;
  sent_count: number;
  delivered_count: number;
  read_count: number;
  replied_count: number;
  failed_count: number;
  created_at: string;
}

export interface BroadcastRecipient {
  id: string;
  broadcast_id: string;
  /**
   * Nullable after migration 004 — becomes NULL when the referenced
   * contact is deleted (ON DELETE SET NULL). History preserved; the
   * UI renders "Unknown" for orphaned rows.
   */
  contact_id: string | null;
  status: RecipientStatus;
  sent_at?: string;
  delivered_at?: string;
  read_at?: string;
  replied_at?: string;
  error_message?: string;
  /**
   * Meta's message id, persisted when the broadcast send succeeds so
   * the webhook can mirror status updates back onto the recipient row.
   * Added in migration 003.
   */
  whatsapp_message_id?: string;
  created_at: string;
  contact?: Contact;
}

// ============================================================
// Automations (migration 006)
// ============================================================

export type AutomationTriggerType =
  | 'new_message_received'
  | 'first_inbound_message'
  | 'keyword_match'
  | 'new_contact_created'
  | 'conversation_assigned'
  | 'tag_added'
  | 'time_based';

export type AutomationStepType =
  | 'send_message'
  | 'send_template'
  | 'add_tag'
  | 'remove_tag'
  | 'assign_conversation'
  | 'update_contact_field'
  | 'create_deal'
  | 'wait'
  | 'condition'
  | 'send_webhook'
  | 'assign_to_ai'
  | 'close_conversation'
  | 'lookup_spreadsheet'
  | 'whatsapp_interaction'
  | 'whatsapp_flow'
  | 'dispatch_test'
  | 'trigger_automation';

export type AutomationLogStatus = 'success' | 'partial' | 'failed';

export interface KeywordMatchTriggerConfig {
  keywords: string[];
  match_type: 'exact' | 'contains';
  case_sensitive?: boolean;
}

export interface TagTriggerConfig {
  tag_id: string;
}

export interface TimeBasedTriggerConfig {
  /** Cron expression or simple HH:mm string; engine can accept either. */
  schedule: string;
  timezone?: string;
}

export type AutomationTriggerConfig =
  | Record<string, never>
  | KeywordMatchTriggerConfig
  | TagTriggerConfig
  | TimeBasedTriggerConfig
  | Record<string, unknown>;

export interface SendMessageStepConfig {
  text: string;
}

export interface SendTemplateStepConfig {
  template_name: string;
  language?: string;
  variables?: Record<string, string>;
}

export interface WhatsAppInteractionItem {
  id: string;
  label: string;
}

export interface WhatsAppInteractionStepConfig {
  header?: string;
  body: string;
  footer?: string;
  items: WhatsAppInteractionItem[];
}

export interface WhatsAppFlowStepConfig {
  flow_id: string;
  screen_id: string;
  initial_data?: Record<string, unknown>;
}

export interface DispatchTestStepConfig {
  /** id of a tests row (test/practice module) to start for the contact */
  test_id: string;
}

export interface DispatchFlowStepConfig {
  /** id of a routing_flows row (branching screening) to start for the contact */
  flow_id: string;
}

export interface TriggerAutomationStepConfig {
  automation_id: string;
}

export interface TagStepConfig {
  tag_id: string;
}

export interface AssignConversationStepConfig {
  mode: 'specific' | 'round_robin';
  agent_id?: string;
}

export interface UpdateContactFieldStepConfig {
  field: string;
  value: string;
}

export interface CreateDealStepConfig {
  pipeline_id: string;
  stage_id: string;
  title: string;
  value?: number;
}

export interface WaitStepConfig {
  amount: number;
  unit: 'minutes' | 'hours' | 'days';
}

export type ConditionSubject =
  | 'contact_field'
  | 'tag_presence'
  | 'message_content'
  | 'time_of_day';

export interface ConditionStepConfig {
  subject: ConditionSubject;
  /** e.g. field name, tag id, substring, or "HH:mm-HH:mm" depending on subject */
  operand?: string;
  /** For contact_field equals / message_content contains — comparison value */
  value?: string;
}

export interface SendWebhookStepConfig {
  url: string;
  headers?: Record<string, string>;
  body_template?: string;
}

export interface AssignToAiStepConfig {
  enable_fallback_to_human?: boolean;
}

export interface BusinessSpreadsheet {
  id: string;
  business_id: string;
  name: string;
  description?: string | null;
  spreadsheet_id: string;
  sheet_name: string;
  reference_column: string;
  return_columns?: string | null;
  /** 'exact' (IDs, phone numbers) or 'contains' (product names). */
  match_type?: 'exact' | 'contains' | null;
  /** When set, only rows whose phone here matches the WhatsApp sender are returned. */
  phone_column?: string | null;
  last_checked_at?: string | null;
  last_check_ok?: boolean | null;
  is_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface LookupSpreadsheetStepConfig {
  /** Optional target spreadsheet id. If empty, uses the first enabled sheet. */
  spreadsheet_id?: string;
  sheet_name: string;
  search_column: string;
  search_value: string;
  /** Map of Spreadsheet Column Name -> Automation Variable Name */
  mapping: Record<string, string>;
}

export type TestMode = 'practice' | 'test';

export interface TestIntroField {
  /** stable key, e.g. "class", "subject" */
  key: string;
  label: string;
  type: 'choice' | 'text';
  /** for choice fields: the options the student picks from */
  options?: string[];
}

export interface TestQuestionOption {
  key: string;
  label: string;
}

export interface TestQuestion {
  id: string;
  test_id: string;
  question: string;
  options: TestQuestionOption[];
  /** option key of the correct answer (or null for ungraded rows) */
  correct_answer?: string | null;
  points: number;
  position: number;
  /** optional note shown after answering in practice mode */
  explanation?: string | null;
  created_at?: string;
}

export interface Test {
  id: string;
  business_id: string;
  title: string;
  description?: string | null;
  start_message?: string | null;
  intro_fields: TestIntroField[];
  mode: TestMode;
  duration_minutes?: number | null;
  pass_mark: number;
  shuffle: boolean;
  is_active: boolean;
  /** entry/screening test: its intro_fields route the student to a target test */
  is_entry?: boolean;
  /** { fieldKey: expectedValue } — marks this test as a routing target */
  route_rules?: Record<string, string> | null;
  created_at: string;
  updated_at: string;
  questions?: TestQuestion[];
  question_count?: number;
}

export type RoutingStepType = 'choice' | 'text';

export interface RoutingStepOption {
  label: string;
  /** jump to another step in the same flow */
  next_step_id?: string | null;
  /** ...or dispatch a test/practice paper directly */
  test_id?: string | null;
}

export interface RoutingFlowStep {
  id: string;
  flow_id: string;
  /** stable routing key, e.g. "class", "subject", "paper" */
  key: string;
  /** the question sent to the student, e.g. "Which class are you in?" */
  prompt: string;
  step_type: RoutingStepType;
  /** for choice steps: each option branches to a step or a test */
  options: RoutingStepOption[];
  /** for text steps: where to continue after the free-text answer */
  next_step_id?: string | null;
  /** for text steps: the test/practice to dispatch straight after the answer */
  test_id?: string | null;
  position: number;
  created_at?: string;
  updated_at?: string;
}

export interface RoutingFlow {
  id: string;
  business_id: string;
  name: string;
  description?: string | null;
  /** id of the first step asked when the flow starts */
  entry_step_id?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  steps?: RoutingFlowStep[];
  step_count?: number;
}

export interface TestAttempt {
  id: string;
  business_id: string;
  user_id: string;
  contact_id: string;
  conversation_id?: string | null;
  test_id: string;
  mode: TestMode;
  routing_answers: Record<string, string>;
  score: number;
  total: number;
  percentage: number;
  correct_count: number;
  passed?: boolean | null;
  timed_out: boolean;
  started_at: string;
  finished_at: string;
  created_at: string;
  /** joined test title when listed */
  test_title?: string;
  contact_name?: string | null;
  contact_phone?: string | null;
}

export type AutomationStepConfig =
  | SendMessageStepConfig
  | SendTemplateStepConfig
  | WhatsAppInteractionStepConfig
  | WhatsAppFlowStepConfig
  | TriggerAutomationStepConfig
  | TagStepConfig
  | AssignConversationStepConfig
  | UpdateContactFieldStepConfig
  | CreateDealStepConfig
  | WaitStepConfig
  | ConditionStepConfig
  | SendWebhookStepConfig
  | AssignToAiStepConfig
  | LookupSpreadsheetStepConfig
  | DispatchTestStepConfig
  | DispatchFlowStepConfig
  | Record<string, never>
  | Record<string, unknown>;

export interface Automation {
  id: string;
  user_id: string;
  name: string;
  description?: string;
  trigger_type: AutomationTriggerType;
  trigger_config: AutomationTriggerConfig;
  is_active: boolean;
  execution_count: number;
  last_executed_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface AutomationStep {
  id: string;
  automation_id: string;
  parent_step_id?: string | null;
  branch?: 'yes' | 'no' | null;
  step_type: AutomationStepType;
  step_config: AutomationStepConfig;
  position: number;
  created_at: string;
}

export interface AutomationLogStepResult {
  step_id: string;
  step_type: AutomationStepType;
  status: 'success' | 'skipped' | 'failed';
  detail?: string;
}

export interface AutomationLog {
  id: string;
  automation_id: string;
  user_id: string;
  contact_id: string | null;
  trigger_event: string;
  steps_executed: AutomationLogStepResult[];
  status: AutomationLogStatus;
  error_message?: string | null;
  created_at: string;
  contact?: Contact;
}

export interface AiSettings {
  id: string;
  user_id: string;
  groq_api_key: string;
  system_prompt: string;
  training_documents?: string[];
  is_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface Transaction {
  id: string;
  business_id: string;
  amount_ugx: number;
  credits_added: number;
  payment_method: "mobile_money" | "card" | "manual_admin";
  payment_reference?: string;
  status: "pending" | "success" | "successful" | "failed";
  timestamp: string;
}

export type WorkflowNodeType = 'menu' | 'question' | 'form' | 'action';

export interface NodeOption {
  id: string;
  node_id: string;
  option_id: string;
  label: string;
  description?: string | null;
  next_node_id?: string | null;
  is_correct_answer: boolean;
  points: number;
  position: number;
  created_at?: string;
  next_node?: { id: string; title: string; node_key: string } | null;
}

export interface WorkflowNode {
  id: string;
  business_id: string;
  parent_node_id?: string | null;
  title: string;
  node_key: string;
  node_type: WorkflowNodeType;
  header_text?: string | null;
  body_text: string;
  footer_text?: string | null;
  metadata?: Record<string, unknown>;
  level: number;
  created_at: string;
  updated_at: string;
  options?: NodeOption[];
  parent_node?: { id: string; title: string; node_key: string } | null;
  children?: WorkflowNode[];
}

export interface WorkflowUserSession {
  id: string;
  business_id: string;
  contact_id: string;
  current_node_id?: string | null;
  quiz_score: number;
  session_data: Record<string, unknown>;
  last_interaction_at: string;
  created_at: string;
  updated_at: string;
}

