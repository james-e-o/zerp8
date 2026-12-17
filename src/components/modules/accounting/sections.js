// Accounting routes and what each page is for. One place, used by both scopes.
// scope: "company" = /accounting, "branch" = /branches/[branchId]/modules/accounting

export const SECTIONS = {
  "company": {
    "general": {
      "title": "General Accounting",
      "description": "Company ledger, journals and period control.",
      "tabs": [
        {
          "value": "journals",
          "label": "Journals",
          "title": "Journals",
          "description": "Manual and system journals for the whole company.",
          "bullets": [
            "Create adjusting and reclassification journals",
            "Review journals posted automatically from Sales, Purchases and Inventory",
            "Reverse a journal instead of editing it"
          ],
          "fed": "Posting events and manual entries",
          "action": {
            "label": "New journal",
            "href": "new"
          }
        },
        {
          "value": "ledger",
          "label": "Ledger",
          "title": "General ledger",
          "description": "Every posted line, by account, with a branch filter.",
          "bullets": [
            "Filter by branch, account and period",
            "Amounts in the branch currency and in company currency",
            "Drill down to the source document"
          ],
          "fed": "Posted journals"
        },
        {
          "value": "trial-balance",
          "label": "Trial balance",
          "title": "Trial balance",
          "description": "Debits and credits per account for a period.",
          "bullets": [
            "Per branch, in its own currency",
            "Consolidated in company currency using the period rates",
            "Checks that debits equal credits"
          ],
          "fed": "Posted journals"
        },
        {
          "value": "chart-of-accounts",
          "label": "Chart of accounts",
          "title": "Chart of accounts",
          "description": "One chart shared by every branch.",
          "bullets": [
            "Account types follow the IFRS statement lines",
            "Used accounts can be switched off, not deleted",
            "Branches cannot change it"
          ],
          "fed": "Accounting settings"
        },
        {
          "value": "periods",
          "label": "Periods",
          "title": "Accounting periods",
          "description": "Open, close and reopen periods for each branch ledger.",
          "bullets": [
            "Grid of periods by branch",
            "Closing checklist before a period locks",
            "Reopening needs a reason and is logged"
          ],
          "fed": "Branch ledgers"
        }
      ]
    },
    "receivables": {
      "title": "Receivables",
      "description": "What customers owe the company, across branches.",
      "tabs": [
        {
          "value": "overview",
          "label": "Overview",
          "title": "Receivables overview",
          "description": "Who owes the company, by branch.",
          "bullets": [
            "Totals in each branch currency and company currency",
            "Largest balances and overdue amounts",
            "Open the branch for the detail"
          ],
          "fed": "Sales invoices, receipts"
        },
        {
          "value": "invoices",
          "label": "Invoices",
          "title": "Invoices",
          "description": "Sales invoices from every branch, read-only.",
          "bullets": [
            "Invoices are created in Sales, not here",
            "Filter by branch, customer and status",
            "Open the invoice in its branch"
          ],
          "fed": "Sales invoices"
        },
        {
          "value": "receipts",
          "label": "Receipts",
          "title": "Receipts",
          "description": "Customer payments received and applied.",
          "bullets": [
            "Central collections across branches",
            "Apply a receipt to one or more invoices",
            "Receipts post to a bank or cash account"
          ],
          "fed": "Receipts"
        },
        {
          "value": "aging",
          "label": "Aging",
          "title": "Receivables aging",
          "description": "Outstanding balances grouped by age.",
          "bullets": [
            "Current, 1-30, 31-60, 61-90 and older",
            "By branch or consolidated",
            "Export for collections"
          ],
          "fed": "Sales invoices, receipts"
        }
      ]
    },
    "payables": {
      "title": "Payables",
      "description": "What the company owes suppliers, across branches.",
      "tabs": [
        {
          "value": "overview",
          "label": "Overview",
          "title": "Payables overview",
          "description": "What the company owes, by branch.",
          "bullets": [
            "Totals in each branch currency and company currency",
            "Bills due soon and overdue",
            "Open the branch for the detail"
          ],
          "fed": "Supplier bills, payments"
        },
        {
          "value": "bills",
          "label": "Bills",
          "title": "Bills",
          "description": "Supplier bills from every branch, read-only.",
          "bullets": [
            "Bills are created in Purchases, not here",
            "Filter by branch, supplier and status",
            "Open the bill in its branch"
          ],
          "fed": "Supplier bills"
        },
        {
          "value": "payments",
          "label": "Payments",
          "title": "Payments",
          "description": "Supplier payments made and applied.",
          "bullets": [
            "Centralised payments across branches",
            "Apply a payment to one or more bills",
            "Payments post from a bank or cash account"
          ],
          "fed": "Supplier payments"
        },
        {
          "value": "aging",
          "label": "Aging",
          "title": "Payables aging",
          "description": "Outstanding bills grouped by age.",
          "bullets": [
            "Current, 1-30, 31-60, 61-90 and older",
            "By branch or consolidated",
            "Plan payment runs"
          ],
          "fed": "Supplier bills, payments"
        }
      ]
    },
    "cash-and-bank": {
      "title": "Cash and Bank",
      "description": "Central treasury and company bank accounts.",
      "tabs": [
        {
          "value": "accounts",
          "label": "Accounts",
          "title": "Bank accounts",
          "description": "Company-level bank and cash accounts.",
          "bullets": [
            "Each account has a currency and a ledger account",
            "Central accounts can receive money from several branches",
            "Branch accounts are managed in the branch"
          ],
          "fed": "Accounting settings"
        },
        {
          "value": "transfers",
          "label": "Transfers",
          "title": "Transfers",
          "description": "Funding between branches and central accounts.",
          "bullets": [
            "Transfers across currencies use the period rate",
            "Each transfer posts due-to and due-from entries",
            "Eliminated when the books are consolidated"
          ],
          "fed": "Manual entries"
        },
        {
          "value": "reconciliation",
          "label": "Reconciliation",
          "title": "Bank reconciliation",
          "description": "Match the bank statement to the ledger.",
          "bullets": [
            "Import or enter statement lines",
            "Match against receipts, payments and transfers",
            "Period close warns about unreconciled accounts"
          ],
          "fed": "Bank statements"
        },
        {
          "value": "cash-position",
          "label": "Cash position",
          "title": "Cash position",
          "description": "Consolidated liquidity across all accounts.",
          "bullets": [
            "Balances per account and per branch",
            "Converted to company currency",
            "As at any date"
          ],
          "fed": "Posted journals"
        }
      ]
    },
    "assets": {
      "title": "Fixed Assets",
      "description": "The company asset register and depreciation.",
      "tabs": [
        {
          "value": "register",
          "label": "Register",
          "title": "Asset register",
          "description": "Every asset, its owner and the branch using it.",
          "bullets": [
            "Assets arrive from Purchases lines of kind asset",
            "Assigned branch and physical location are separate",
            "Cost, accumulated depreciation and carrying amount"
          ],
          "fed": "Purchases (asset lines)"
        },
        {
          "value": "categories",
          "label": "Categories",
          "title": "Asset categories",
          "description": "Useful life and depreciation method per category.",
          "bullets": [
            "Straight-line and reducing balance",
            "Residual value and useful life (IAS 16)",
            "Ledger accounts per category"
          ],
          "fed": "Accounting settings"
        },
        {
          "value": "depreciation",
          "label": "Depreciation",
          "title": "Depreciation",
          "description": "Run depreciation for a period.",
          "bullets": [
            "Preview, then post",
            "Expense attributed to the branch using the asset",
            "Part of the period-close checklist"
          ],
          "fed": "Asset register"
        },
        {
          "value": "disposals",
          "label": "Disposals",
          "title": "Disposals",
          "description": "Sell or scrap an asset.",
          "bullets": [
            "Gain or loss against carrying amount",
            "Stops depreciation from the disposal date",
            "Posts to the ledger"
          ],
          "fed": "Asset register"
        }
      ]
    },
    "taxation": {
      "title": "Taxation",
      "description": "Tax registrations, returns and the tax ledger.",
      "tabs": [
        {
          "value": "tax-codes",
          "label": "Tax codes",
          "title": "Tax codes",
          "description": "Every branch's tax codes, read-only.",
          "bullets": [
            "Codes are edited in each branch's settings",
            "Compare rates and treatments across branches",
            "Open the branch settings to change a code"
          ],
          "fed": "Branch settings"
        },
        {
          "value": "registrations",
          "label": "Registrations",
          "title": "Tax registrations",
          "description": "Tax jurisdictions and the branches that use them.",
          "bullets": [
            "Registration numbers and filing periods",
            "Branches in the same registration file together",
            "Prepared for multi-country companies"
          ],
          "fed": "Company settings"
        },
        {
          "value": "returns",
          "label": "Returns",
          "title": "Tax returns",
          "description": "Prepare and file a return for a period.",
          "bullets": [
            "Output tax less recoverable input tax",
            "Zero-rated, exempt and out-of-scope reported separately",
            "Locks the period's tax lines once filed"
          ],
          "fed": "Tax ledger"
        },
        {
          "value": "tax-ledger",
          "label": "Tax ledger",
          "title": "Tax ledger",
          "description": "Every taxed line, by code and period.",
          "bullets": [
            "Output tax, input tax and non-recoverable tax",
            "Drill down to the document",
            "Reconciles to the ledger accounts"
          ],
          "fed": "Posting events"
        }
      ]
    },
    "income-expenses": {
      "title": "Income and Expenses",
      "description": "Consolidated view of branch income and expenses.",
      "tabs": [
        {
          "value": "summary",
          "label": "Summary",
          "title": "Income and expenses summary",
          "description": "Income and expenses by branch and category.",
          "bullets": [
            "Read only: entries are made in each branch",
            "Branch currency and company currency",
            "Compare branches and periods"
          ],
          "fed": "Branch ledgers"
        },
        {
          "value": "categories",
          "label": "Categories",
          "title": "Categories",
          "description": "Categories shared by every branch.",
          "bullets": [
            "Each category maps to an account in the shared chart",
            "Switch off a category without losing history",
            "Branches choose from these"
          ],
          "fed": "Posting rules"
        }
      ]
    },
    "reports": {
      "title": "Financial Reports",
      "description": "Statements for the company, built from every branch ledger.",
      "tabs": [
        {
          "value": "income-statement",
          "label": "Income statement",
          "title": "Income statement",
          "description": "Profit or loss for a period.",
          "bullets": [
            "Consolidated in company currency",
            "Filter by branch",
            "Compare periods"
          ],
          "fed": "Posted journals"
        },
        {
          "value": "balance-sheet",
          "label": "Balance sheet",
          "title": "Balance sheet",
          "description": "Financial position at a date.",
          "bullets": [
            "Assets, liabilities and equity",
            "Branch balances translated at the closing rate",
            "Includes the translation difference in equity"
          ],
          "fed": "Posted journals"
        },
        {
          "value": "cash-flow",
          "label": "Cash flow",
          "title": "Cash flow statement",
          "description": "Where cash came from and went.",
          "bullets": [
            "Operating, investing and financing activities",
            "Indirect method",
            "Consolidated or per branch"
          ],
          "fed": "Posted journals"
        },
        {
          "value": "changes-in-equity",
          "label": "Changes in equity",
          "title": "Statement of changes in equity",
          "description": "Movements in equity for a period.",
          "bullets": [
            "Profit, dividends and other movements",
            "Translation difference shown separately",
            "Required by IFRS"
          ],
          "fed": "Posted journals"
        },
        {
          "value": "consolidation",
          "label": "Consolidation",
          "title": "Consolidation",
          "description": "Branch ledgers translated into company currency.",
          "bullets": [
            "Closing rate for the balance sheet",
            "Average rate for income and expenses",
            "Translation difference and branch-to-branch eliminations"
          ],
          "fed": "Branch ledgers, exchange rates"
        },
        {
          "value": "branch-comparison",
          "label": "Branch comparison",
          "title": "Branch comparison",
          "description": "Branches side by side.",
          "bullets": [
            "Revenue, cost and profit per branch",
            "In company currency",
            "Same period or across periods"
          ],
          "fed": "Posted journals"
        },
        {
          "value": "inventory-valuation",
          "label": "Inventory valuation",
          "title": "Inventory valuation",
          "description": "Stock value of every branch, summed in company currency.",
          "bullets": [
            "Read only: stock is valued in each branch",
            "Branch currency and company currency",
            "Reconciled to the inventory account per branch"
          ],
          "fed": "Branch stock valuation"
        }
      ]
    },
    "budgeting": {
      "title": "Budgeting",
      "description": "Company budgets and allocations.",
      "tabs": [
        {
          "value": "budgets",
          "label": "Budgets",
          "title": "Budgets",
          "description": "Budgets by account, branch and period.",
          "bullets": [
            "Allocate to branches",
            "Draft, approve, lock",
            "Uses the approval engine"
          ],
          "fed": "Manual entries",
          "action": {
            "label": "New budget",
            "href": "new"
          }
        },
        {
          "value": "vs-actual",
          "label": "Vs actual",
          "title": "Budget vs actual",
          "description": "Budget compared with the ledger.",
          "bullets": [
            "By account and branch",
            "Variance in amount and percent",
            "Consolidated in company currency"
          ],
          "fed": "Budgets, posted journals"
        }
      ]
    },
    "settings": {
      "title": "Accounting Settings",
      "description": "Financial year, rates, posting rules and numbering.",
      "tabs": [
        {
          "value": "general",
          "label": "General",
          "title": "General",
          "description": "Financial year, accounting start date and base policies.",
          "bullets": [
            "Financial year from the company profile",
            "Accounting start date and opening balances",
            "Inventory costing method is shown here, set in Inventory"
          ],
          "fed": "Company settings"
        },
        {
          "value": "exchange-rates",
          "label": "Exchange rates",
          "title": "Exchange rates",
          "description": "How branch currencies are translated.",
          "bullets": [
            "Method: period rates (IFRS) or one fixed rate per branch",
            "Closing and average rate for each period",
            "Starting rate comes from branch creation"
          ],
          "fed": "Branch currencies"
        },
        {
          "value": "posting-rules",
          "label": "Posting rules",
          "title": "Posting rules",
          "description": "Which events post to which accounts.",
          "bullets": [
            "Sales, purchases, stock, payments, tax and depreciation",
            "Expense and asset categories map to accounts",
            "Changes apply from the next posting"
          ],
          "fed": "Chart of accounts"
        },
        {
          "value": "numbering",
          "label": "Numbering",
          "title": "Numbering",
          "description": "Journal and document number sequences.",
          "bullets": [
            "Prefix, next number and padding",
            "Per branch",
            "Gaps are never reused"
          ],
          "fed": "Accounting settings"
        }
      ]
    }
  },
  "branch": {
    "general": {
      "title": "General Accounting",
      "description": "This branch's journals and ledger.",
      "tabs": [
        {
          "value": "journals",
          "label": "Journals",
          "title": "Journals",
          "description": "Journals for this branch.",
          "bullets": [
            "Create journals in the branch currency",
            "Review journals posted automatically from Sales, Purchases and Inventory",
            "Reverse a journal instead of editing it"
          ],
          "fed": "Posting events and manual entries",
          "action": {
            "label": "New journal",
            "href": "new"
          }
        },
        {
          "value": "ledger",
          "label": "Ledger",
          "title": "Ledger",
          "description": "Every posted line for this branch, by account.",
          "bullets": [
            "Filter by account and period",
            "Branch currency amounts",
            "Drill down to the source document"
          ],
          "fed": "Posted journals"
        },
        {
          "value": "trial-balance",
          "label": "Trial balance",
          "title": "Trial balance",
          "description": "Debits and credits for this branch.",
          "bullets": [
            "In the branch currency",
            "Checks that debits equal credits",
            "Open or closed period shown"
          ],
          "fed": "Posted journals"
        }
      ]
    },
    "receivables": {
      "title": "Receivables",
      "description": "What customers owe this branch.",
      "tabs": [
        {
          "value": "overview",
          "label": "Overview",
          "title": "Receivables overview",
          "description": "Who owes this branch.",
          "bullets": [
            "Total and overdue",
            "Largest balances",
            "Open a customer for the detail"
          ],
          "fed": "Sales invoices, receipts"
        },
        {
          "value": "invoices",
          "label": "Invoices",
          "title": "Invoices",
          "description": "Sales invoices for this branch, read-only.",
          "bullets": [
            "Invoices are created in Sales, not here",
            "Filter by customer and status",
            "Open the invoice in Sales"
          ],
          "fed": "Sales invoices"
        },
        {
          "value": "receipts",
          "label": "Receipts",
          "title": "Receipts",
          "description": "Record and apply customer payments.",
          "bullets": [
            "Apply a receipt to one or more invoices",
            "Receipts post to a branch bank or cash account",
            "Overpayments held as credit"
          ],
          "fed": "Receipts"
        },
        {
          "value": "credit-notes",
          "label": "Credit notes",
          "title": "Credit notes",
          "description": "Credits against invoices, including write-offs.",
          "bullets": [
            "Created from Sales returns",
            "Write off small or bad balances with a reason",
            "Posts to the ledger"
          ],
          "fed": "Sales returns"
        },
        {
          "value": "aging",
          "label": "Aging",
          "title": "Receivables aging",
          "description": "Outstanding balances grouped by age.",
          "bullets": [
            "Current, 1-30, 31-60, 61-90 and older",
            "By customer",
            "Export for collections"
          ],
          "fed": "Sales invoices, receipts"
        }
      ]
    },
    "payables": {
      "title": "Payables",
      "description": "What this branch owes suppliers.",
      "tabs": [
        {
          "value": "overview",
          "label": "Overview",
          "title": "Payables overview",
          "description": "What this branch owes.",
          "bullets": [
            "Total and overdue",
            "Bills due soon",
            "Open a supplier for the detail"
          ],
          "fed": "Supplier bills, payments"
        },
        {
          "value": "bills",
          "label": "Bills",
          "title": "Bills",
          "description": "Supplier bills for this branch, read-only.",
          "bullets": [
            "Bills are created in Purchases, not here",
            "Filter by supplier and status",
            "Open the bill in Purchases"
          ],
          "fed": "Supplier bills"
        },
        {
          "value": "payments",
          "label": "Payments",
          "title": "Payments",
          "description": "Record and apply supplier payments.",
          "bullets": [
            "Apply a payment to one or more bills",
            "Payments post from a branch bank or cash account",
            "Advances held as supplier credit"
          ],
          "fed": "Supplier payments"
        },
        {
          "value": "aging",
          "label": "Aging",
          "title": "Payables aging",
          "description": "Outstanding bills grouped by age.",
          "bullets": [
            "Current, 1-30, 31-60, 61-90 and older",
            "By supplier",
            "Plan payments"
          ],
          "fed": "Supplier bills, payments"
        }
      ]
    },
    "inventory": {
      "title": "Inventory",
      "description": "Stock valuation and how it ties to the ledger. Stock movements themselves stay in the Inventory module.",
      "tabs": [
        {
          "value": "valuation",
          "label": "Valuation",
          "title": "Stock valuation",
          "description": "Quantity times cost per item, as at a date.",
          "bullets": [
            "Uses the costing method already set for the company",
            "Per warehouse and per item",
            "Export the stock ledger statement"
          ],
          "fed": "Inventory movements"
        },
        {
          "value": "postings",
          "label": "Postings",
          "title": "Stock postings",
          "description": "Each stock movement and the journal it produced.",
          "bullets": [
            "Receipts, issues, adjustments and transfers",
            "Open the movement or the journal",
            "Shows movements that failed to post"
          ],
          "fed": "Posting events"
        },
        {
          "value": "grni",
          "label": "GRNI and variances",
          "title": "GRNI and variances",
          "description": "Goods received not invoiced, price variances and stock in transit.",
          "bullets": [
            "Receipts waiting for a bill",
            "Price variance when the bill differs from the order",
            "Stock in transit between branches"
          ],
          "fed": "Purchases, Inventory"
        },
        {
          "value": "reconciliation",
          "label": "Reconciliation",
          "title": "Stock to ledger reconciliation",
          "description": "Stock valuation compared with the inventory account.",
          "bullets": [
            "Flags any difference",
            "Control account cannot be posted manually",
            "Checked at period close"
          ],
          "fed": "Stock valuation, general ledger"
        }
      ]
    },
    "cash-and-bank": {
      "title": "Cash and Bank",
      "description": "This branch's bank accounts and petty cash.",
      "tabs": [
        {
          "value": "accounts",
          "label": "Accounts",
          "title": "Accounts",
          "description": "Branch bank accounts and petty cash.",
          "bullets": [
            "Each account has a currency and a ledger account",
            "Balances as at today",
            "Switch off an account that is no longer used"
          ],
          "fed": "Accounting settings"
        },
        {
          "value": "transactions",
          "label": "Transactions",
          "title": "Transactions",
          "description": "Money in and out of each account.",
          "bullets": [
            "Receipts, payments and transfers",
            "Filter by account and date",
            "Open the source document"
          ],
          "fed": "Receipts, payments"
        },
        {
          "value": "reconciliation",
          "label": "Reconciliation",
          "title": "Bank reconciliation",
          "description": "Match the bank statement to the ledger.",
          "bullets": [
            "Import or enter statement lines",
            "Match against transactions",
            "Unreconciled items shown at period close"
          ],
          "fed": "Bank statements"
        }
      ]
    },
    "assets": {
      "title": "Fixed Assets",
      "description": "Assets assigned to this branch.",
      "tabs": [
        {
          "value": "register",
          "label": "Register",
          "title": "Assigned assets",
          "description": "Assets this branch uses.",
          "bullets": [
            "Owner is the company; the branch is where it is used",
            "Cost, accumulated depreciation and carrying amount",
            "Assets arrive from Purchases lines of kind asset"
          ],
          "fed": "Purchases (asset lines)"
        },
        {
          "value": "depreciation",
          "label": "Depreciation",
          "title": "Depreciation",
          "description": "Depreciation charged to this branch.",
          "bullets": [
            "Preview by period",
            "Posted by the company at period close",
            "Expense attributed to this branch"
          ],
          "fed": "Asset register"
        }
      ]
    },
    "taxation": {
      "title": "Taxation",
      "description": "Tax recorded by this branch.",
      "tabs": [
        {
          "value": "transactions",
          "label": "Transactions",
          "title": "Tax transactions",
          "description": "Every taxed line for this branch.",
          "bullets": [
            "Output tax, input tax and non-recoverable tax",
            "By tax code and period",
            "Open the document"
          ],
          "fed": "Posting events"
        },
        {
          "value": "returns",
          "label": "Returns",
          "title": "Tax returns",
          "description": "Returns that include this branch.",
          "bullets": [
            "Status of each filing period",
            "Read-only here; filed from Company Accounting",
            "Links to the tax transactions"
          ],
          "fed": "Tax ledger"
        }
      ]
    },
    "income-expenses": {
      "title": "Income and Expenses",
      "description": "Day-to-day costs and other income of this branch, recorded here in Accounting.",
      "tabs": [
        {
          "value": "expenses",
          "label": "Expenses",
          "title": "Expenses",
          "description": "Rent, utilities, transport and other costs.",
          "bullets": [
            "Costs that do not come from a purchase order",
            "Paid, on account or from petty cash",
            "Posts to the expense account of the category"
          ],
          "fed": "Entries made here",
          "action": {
            "label": "New expense",
            "href": "new"
          }
        },
        {
          "value": "income",
          "label": "Income",
          "title": "Other income",
          "description": "Income that is not a sale, such as interest or sundry receipts.",
          "bullets": [
            "Received into a bank or cash account",
            "Posts to the income account of the category",
            "Sales revenue never comes through here"
          ],
          "fed": "Entries made here",
          "action": {
            "label": "New income",
            "href": "new"
          }
        },
        {
          "value": "categories",
          "label": "Categories",
          "title": "Categories",
          "description": "Group expenses and income for reporting.",
          "bullets": [
            "Each category maps to an account in posting rules",
            "Switch off a category without losing history",
            "Expense categories are shared with Purchases expense lines"
          ],
          "fed": "Posting rules"
        }
      ]
    },
    "reports": {
      "title": "Financial Reports",
      "description": "This branch's statements, in its own currency.",
      "tabs": [
        {
          "value": "income-statement",
          "label": "Income statement",
          "title": "Income statement",
          "description": "Profit or loss for this branch.",
          "bullets": [
            "Branch currency",
            "Compare periods",
            "Export"
          ],
          "fed": "Posted journals"
        },
        {
          "value": "balance-sheet",
          "label": "Balance sheet",
          "title": "Balance sheet",
          "description": "Financial position of this branch.",
          "bullets": [
            "Branch currency",
            "As at any date",
            "Export"
          ],
          "fed": "Posted journals"
        },
        {
          "value": "cash-flow",
          "label": "Cash flow",
          "title": "Cash flow statement",
          "description": "Cash movements for this branch.",
          "bullets": [
            "Operating, investing and financing",
            "Indirect method",
            "Branch currency"
          ],
          "fed": "Posted journals"
        },
        {
          "value": "changes-in-equity",
          "label": "Changes in equity",
          "title": "Statement of changes in equity",
          "description": "Equity movements for this branch.",
          "bullets": [
            "Profit and other movements",
            "Branch currency",
            "Required by IFRS"
          ],
          "fed": "Posted journals"
        }
      ]
    }
  }
}

export const OVERVIEW = {
  "company": {
    "title": "Company Accounting",
    "description": "Consolidated view of every branch.",
    "bullets": [
      "Consolidated cash, receivables, payables and profit in company currency",
      "One row per branch, in its own currency",
      "Period status for each branch ledger",
      "Items waiting to be posted"
    ],
    "fed": "Branch ledgers"
  },
  "branch": {
    "title": "Branch Accounting",
    "description": "This branch's financial position.",
    "bullets": [
      "Cash, receivables, payables and profit in the branch currency",
      "Period status",
      "Items waiting to be posted",
      "Recent journals"
    ],
    "fed": "Branch ledger"
  }
}

export function getSection(scope, section) {
  return SECTIONS[scope]?.[section] || null
}

export function getTab(scope, section, tab) {
  return getSection(scope, section)?.tabs.find((t) => t.value === tab) || null
}
