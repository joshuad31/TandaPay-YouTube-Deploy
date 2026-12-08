// Generated from out/TandaPay.sol/TandaPay.json. Do not edit by hand.
export const tandaPayAbi = [
  {
    "type": "constructor",
    "inputs": [
      {
        "name": "token_",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "deployerAgent_",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "timeZone_",
        "type": "string",
        "internalType": "string"
      },
      {
        "name": "communityId_",
        "type": "bytes32",
        "internalType": "bytes32"
      },
      {
        "name": "charterHash_",
        "type": "bytes32",
        "internalType": "bytes32"
      }
    ],
    "stateMutability": "nonpayable"
  },
  {
    "type": "fallback",
    "stateMutability": "payable"
  },
  {
    "type": "receive",
    "stateMutability": "payable"
  },
  {
    "type": "function",
    "name": "BPS",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "CLAIM_CURE",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "FRACTURE_BPS",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "HANDOVER_DELAY",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "LEADER_INACTIVE_DELAY",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "MAX_MEMBERS",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "MAX_SUBGROUPS",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "PREMIUM_CURE",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "acceptSecretaryRole",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "nonce",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "accounting",
    "inputs": [],
    "outputs": [
      {
        "name": "b",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "u",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "s",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "q",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "l",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "x",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "f",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "o",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "activateBootstrap",
    "inputs": [
      {
        "name": "digest",
        "type": "bytes32",
        "internalType": "bytes32"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "admittedAt",
    "inputs": [
      {
        "name": "memberId_",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "advance",
    "inputs": [
      {
        "name": "maxSteps",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "done",
        "type": "bool",
        "internalType": "bool"
      },
      {
        "name": "pending",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "advocate",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "address"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "appendCalendarMonths",
    "inputs": [
      {
        "name": "additions",
        "type": "tuple[]",
        "internalType": "struct TandaPay.MonthConfig[]",
        "components": [
          {
            "name": "year",
            "type": "uint16",
            "internalType": "uint16"
          },
          {
            "name": "month",
            "type": "uint8",
            "internalType": "uint8"
          },
          {
            "name": "stage1Start",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "start",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "end",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "stage3End",
            "type": "uint64",
            "internalType": "uint64"
          }
        ]
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "appendNextCalendarMonths",
    "inputs": [
      {
        "name": "count",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "applyBootstrapPages",
    "inputs": [
      {
        "name": "digest",
        "type": "bytes32",
        "internalType": "bytes32"
      },
      {
        "name": "pages",
        "type": "tuple[]",
        "internalType": "struct TandaPay.BootstrapPage[]",
        "components": [
          {
            "name": "section",
            "type": "uint8",
            "internalType": "uint8"
          },
          {
            "name": "globalPageIndex",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "records",
            "type": "bytes",
            "internalType": "bytes"
          }
        ]
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "approveAssignment",
    "inputs": [
      {
        "name": "assignmentId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "memberId_",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "toSubgroupId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "accepted",
        "type": "bool",
        "internalType": "bool"
      },
      {
        "name": "effectivePeriodId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "nonce",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "deadline",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "leaderSignature",
        "type": "bytes",
        "internalType": "bytes"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "assignmentIdByMember",
    "inputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "assignmentInfo",
    "inputs": [
      {
        "name": "assignmentId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "tuple",
        "internalType": "struct TandaPay.Assignment",
        "components": [
          {
            "name": "memberId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "fromSubgroupId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "toSubgroupId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "effectivePeriodId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "expiry",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "status",
            "type": "uint8",
            "internalType": "enum TandaPay.AssignmentStatus"
          },
          {
            "name": "approvalHash",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ]
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "auditLedger",
    "inputs": [],
    "outputs": [
      {
        "name": "ok",
        "type": "bool",
        "internalType": "bool"
      },
      {
        "name": "b",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "u",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "s",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "q",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "l",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "x",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "f",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "o",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "availableRefund",
    "inputs": [
      {
        "name": "memberId_",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "basePremiumFor",
    "inputs": [
      {
        "name": "periodId_",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "baseState",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint8",
        "internalType": "enum TandaPay.BaseState"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "beginBootstrap",
    "inputs": [
      {
        "name": "cfg",
        "type": "tuple",
        "internalType": "struct TandaPay.InitializeConfig",
        "components": [
          {
            "name": "charterHash",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "timeZone",
            "type": "string",
            "internalType": "string"
          },
          {
            "name": "initialCR",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "secretary",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "advocate",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "successors",
            "type": "uint256[]",
            "internalType": "uint256[]"
          },
          {
            "name": "members",
            "type": "tuple[]",
            "internalType": "struct TandaPay.MemberConfig[]",
            "components": [
              {
                "name": "key",
                "type": "address",
                "internalType": "address"
              },
              {
                "name": "subgroupId",
                "type": "uint256",
                "internalType": "uint256"
              },
              {
                "name": "joiningPledgeHash",
                "type": "bytes32",
                "internalType": "bytes32"
              }
            ]
          },
          {
            "name": "subgroups",
            "type": "tuple[]",
            "internalType": "struct TandaPay.SubgroupConfig[]",
            "components": [
              {
                "name": "leaderMemberId",
                "type": "uint256",
                "internalType": "uint256"
              },
              {
                "name": "metadataHash",
                "type": "bytes32",
                "internalType": "bytes32"
              }
            ]
          },
          {
            "name": "calendar",
            "type": "tuple[]",
            "internalType": "struct TandaPay.MonthConfig[]",
            "components": [
              {
                "name": "year",
                "type": "uint16",
                "internalType": "uint16"
              },
              {
                "name": "month",
                "type": "uint8",
                "internalType": "uint8"
              },
              {
                "name": "stage1Start",
                "type": "uint64",
                "internalType": "uint64"
              },
              {
                "name": "start",
                "type": "uint64",
                "internalType": "uint64"
              },
              {
                "name": "end",
                "type": "uint64",
                "internalType": "uint64"
              },
              {
                "name": "stage3End",
                "type": "uint64",
                "internalType": "uint64"
              }
            ]
          },
          {
            "name": "initialMonthIndex",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "timeZoneRule",
            "type": "tuple",
            "internalType": "struct TandaPay.TimeZoneRule",
            "components": [
              {
                "name": "standardOffset",
                "type": "int32",
                "internalType": "int32"
              },
              {
                "name": "daylightOffset",
                "type": "int32",
                "internalType": "int32"
              },
              {
                "name": "hasDST",
                "type": "bool",
                "internalType": "bool"
              },
              {
                "name": "startMonth",
                "type": "uint8",
                "internalType": "uint8"
              },
              {
                "name": "startWeek",
                "type": "uint8",
                "internalType": "uint8"
              },
              {
                "name": "startWeekday",
                "type": "uint8",
                "internalType": "uint8"
              },
              {
                "name": "startTime",
                "type": "uint32",
                "internalType": "uint32"
              },
              {
                "name": "endMonth",
                "type": "uint8",
                "internalType": "uint8"
              },
              {
                "name": "endWeek",
                "type": "uint8",
                "internalType": "uint8"
              },
              {
                "name": "endWeekday",
                "type": "uint8",
                "internalType": "uint8"
              },
              {
                "name": "endTime",
                "type": "uint32",
                "internalType": "uint32"
              }
            ]
          }
        ]
      },
      {
        "name": "expectedDigest",
        "type": "bytes32",
        "internalType": "bytes32"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "bootstrapPageHash",
    "inputs": [
      {
        "name": "pageIndex",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "bytes32",
        "internalType": "bytes32"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "bootstrapStatus",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "tuple",
        "internalType": "struct TandaPay.BootstrapStatus",
        "components": [
          {
            "name": "digest",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "phase",
            "type": "uint8",
            "internalType": "enum TandaPay.BootstrapPhase"
          },
          {
            "name": "nextPage",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "totalPages",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "foundersLoaded",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "subgroupsLoaded",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "successorsLoaded",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "calendarMonthsLoaded",
            "type": "uint32",
            "internalType": "uint32"
          }
        ]
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "calendarMonthConfig",
    "inputs": [
      {
        "name": "year",
        "type": "uint16",
        "internalType": "uint16"
      },
      {
        "name": "month",
        "type": "uint8",
        "internalType": "uint8"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "tuple",
        "internalType": "struct TandaPay.MonthConfig",
        "components": [
          {
            "name": "year",
            "type": "uint16",
            "internalType": "uint16"
          },
          {
            "name": "month",
            "type": "uint8",
            "internalType": "uint8"
          },
          {
            "name": "stage1Start",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "start",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "end",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "stage3End",
            "type": "uint64",
            "internalType": "uint64"
          }
        ]
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "calendarMonthsRemaining",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "charterHash",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "bytes32",
        "internalType": "bytes32"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "claimHaltDeadline",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "claimInfo",
    "inputs": [
      {
        "name": "claimId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "tuple",
        "internalType": "struct TandaPay.Claim",
        "components": [
          {
            "name": "incidentPeriodId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "incidentAt",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "evidenceVersion",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "evidenceHash",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "filingHash",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "reviewHash",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "writeupHash",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "leaderReviewHash",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "reviewedBundleHash",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "status",
            "type": "uint8",
            "internalType": "enum TandaPay.ClaimStatus"
          },
          {
            "name": "filerId",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "filedAt",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "fundingPeriodId",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "frozenVersion",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "whitelistedAt",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "claimants",
            "type": "uint32[]",
            "internalType": "uint32[]"
          },
          {
            "name": "awards",
            "type": "uint256[]",
            "internalType": "uint256[]"
          },
          {
            "name": "paid",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "claimMetadata",
    "inputs": [
      {
        "name": "claimId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "tuple",
        "internalType": "struct TandaPay.ClaimMetadata",
        "components": [
          {
            "name": "fundingPeriodId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "filedAt",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "whitelistedAt",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "filer",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "currentVersion",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "currentEvidenceHash",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "currentFilingHash",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "frozenVersion",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "frozenEvidenceHash",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "frozenFilingHash",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "frozenBundleHash",
            "type": "bytes32",
            "internalType": "bytes32"
          }
        ]
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "claimPayout",
    "inputs": [
      {
        "name": "periodId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "claimantAward",
    "inputs": [
      {
        "name": "periodId_",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "memberId_",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "award",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "paid",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "closeStage3",
    "inputs": [
      {
        "name": "periodId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "communityId",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "bytes32",
        "internalType": "bytes32"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "computeBootstrapDigest",
    "inputs": [
      {
        "name": "cfg",
        "type": "tuple",
        "internalType": "struct TandaPay.InitializeConfig",
        "components": [
          {
            "name": "charterHash",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "timeZone",
            "type": "string",
            "internalType": "string"
          },
          {
            "name": "initialCR",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "secretary",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "advocate",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "successors",
            "type": "uint256[]",
            "internalType": "uint256[]"
          },
          {
            "name": "members",
            "type": "tuple[]",
            "internalType": "struct TandaPay.MemberConfig[]",
            "components": [
              {
                "name": "key",
                "type": "address",
                "internalType": "address"
              },
              {
                "name": "subgroupId",
                "type": "uint256",
                "internalType": "uint256"
              },
              {
                "name": "joiningPledgeHash",
                "type": "bytes32",
                "internalType": "bytes32"
              }
            ]
          },
          {
            "name": "subgroups",
            "type": "tuple[]",
            "internalType": "struct TandaPay.SubgroupConfig[]",
            "components": [
              {
                "name": "leaderMemberId",
                "type": "uint256",
                "internalType": "uint256"
              },
              {
                "name": "metadataHash",
                "type": "bytes32",
                "internalType": "bytes32"
              }
            ]
          },
          {
            "name": "calendar",
            "type": "tuple[]",
            "internalType": "struct TandaPay.MonthConfig[]",
            "components": [
              {
                "name": "year",
                "type": "uint16",
                "internalType": "uint16"
              },
              {
                "name": "month",
                "type": "uint8",
                "internalType": "uint8"
              },
              {
                "name": "stage1Start",
                "type": "uint64",
                "internalType": "uint64"
              },
              {
                "name": "start",
                "type": "uint64",
                "internalType": "uint64"
              },
              {
                "name": "end",
                "type": "uint64",
                "internalType": "uint64"
              },
              {
                "name": "stage3End",
                "type": "uint64",
                "internalType": "uint64"
              }
            ]
          },
          {
            "name": "initialMonthIndex",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "timeZoneRule",
            "type": "tuple",
            "internalType": "struct TandaPay.TimeZoneRule",
            "components": [
              {
                "name": "standardOffset",
                "type": "int32",
                "internalType": "int32"
              },
              {
                "name": "daylightOffset",
                "type": "int32",
                "internalType": "int32"
              },
              {
                "name": "hasDST",
                "type": "bool",
                "internalType": "bool"
              },
              {
                "name": "startMonth",
                "type": "uint8",
                "internalType": "uint8"
              },
              {
                "name": "startWeek",
                "type": "uint8",
                "internalType": "uint8"
              },
              {
                "name": "startWeekday",
                "type": "uint8",
                "internalType": "uint8"
              },
              {
                "name": "startTime",
                "type": "uint32",
                "internalType": "uint32"
              },
              {
                "name": "endMonth",
                "type": "uint8",
                "internalType": "uint8"
              },
              {
                "name": "endWeek",
                "type": "uint8",
                "internalType": "uint8"
              },
              {
                "name": "endWeekday",
                "type": "uint8",
                "internalType": "uint8"
              },
              {
                "name": "endTime",
                "type": "uint32",
                "internalType": "uint32"
              }
            ]
          }
        ]
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "bytes32",
        "internalType": "bytes32"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "confirmEmergencySecretary",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "nomineeMemberId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "nonce",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "contribution",
    "inputs": [
      {
        "name": "periodId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "memberId_",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "tuple",
        "internalType": "struct TandaPay.Contribution",
        "components": [
          {
            "name": "base",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "paid",
            "type": "bool",
            "internalType": "bool"
          },
          {
            "name": "defected",
            "type": "bool",
            "internalType": "bool"
          },
          {
            "name": "finalized",
            "type": "bool",
            "internalType": "bool"
          },
          {
            "name": "finalizedReserve",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "coverageRequirement",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "createSubgroup",
    "inputs": [
      {
        "name": "leaderMemberId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "metadataHash",
        "type": "bytes32",
        "internalType": "bytes32"
      },
      {
        "name": "effectivePeriodId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "nonce",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "currentPeriodId",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "declareGracefulExit",
    "inputs": [
      {
        "name": "finalPeriodId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "nonce",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "defect",
    "inputs": [
      {
        "name": "periodId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "claimIds",
        "type": "uint256[]",
        "internalType": "uint256[]"
      },
      {
        "name": "nonce",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "deployerAgent",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "address"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "emergencyUsedPeriodId",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "fileClaimCommitment",
    "inputs": [
      {
        "name": "q",
        "type": "tuple",
        "internalType": "struct TandaPay.FileClaimInput",
        "components": [
          {
            "name": "incidentPeriodId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "incidentAt",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "coClaimants",
            "type": "address[]",
            "internalType": "address[]"
          },
          {
            "name": "evidenceHash",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "evidenceVersion",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "filingHash",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "nonce",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "finalizeClaim",
    "inputs": [
      {
        "name": "periodId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "claimIds",
        "type": "uint256[]",
        "internalType": "uint256[]"
      },
      {
        "name": "nonce",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "firstInitPayment",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "initialize",
    "inputs": [
      {
        "name": "cfg",
        "type": "tuple",
        "internalType": "struct TandaPay.InitializeConfig",
        "components": [
          {
            "name": "charterHash",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "timeZone",
            "type": "string",
            "internalType": "string"
          },
          {
            "name": "initialCR",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "secretary",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "advocate",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "successors",
            "type": "uint256[]",
            "internalType": "uint256[]"
          },
          {
            "name": "members",
            "type": "tuple[]",
            "internalType": "struct TandaPay.MemberConfig[]",
            "components": [
              {
                "name": "key",
                "type": "address",
                "internalType": "address"
              },
              {
                "name": "subgroupId",
                "type": "uint256",
                "internalType": "uint256"
              },
              {
                "name": "joiningPledgeHash",
                "type": "bytes32",
                "internalType": "bytes32"
              }
            ]
          },
          {
            "name": "subgroups",
            "type": "tuple[]",
            "internalType": "struct TandaPay.SubgroupConfig[]",
            "components": [
              {
                "name": "leaderMemberId",
                "type": "uint256",
                "internalType": "uint256"
              },
              {
                "name": "metadataHash",
                "type": "bytes32",
                "internalType": "bytes32"
              }
            ]
          },
          {
            "name": "calendar",
            "type": "tuple[]",
            "internalType": "struct TandaPay.MonthConfig[]",
            "components": [
              {
                "name": "year",
                "type": "uint16",
                "internalType": "uint16"
              },
              {
                "name": "month",
                "type": "uint8",
                "internalType": "uint8"
              },
              {
                "name": "stage1Start",
                "type": "uint64",
                "internalType": "uint64"
              },
              {
                "name": "start",
                "type": "uint64",
                "internalType": "uint64"
              },
              {
                "name": "end",
                "type": "uint64",
                "internalType": "uint64"
              },
              {
                "name": "stage3End",
                "type": "uint64",
                "internalType": "uint64"
              }
            ]
          },
          {
            "name": "initialMonthIndex",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "timeZoneRule",
            "type": "tuple",
            "internalType": "struct TandaPay.TimeZoneRule",
            "components": [
              {
                "name": "standardOffset",
                "type": "int32",
                "internalType": "int32"
              },
              {
                "name": "daylightOffset",
                "type": "int32",
                "internalType": "int32"
              },
              {
                "name": "hasDST",
                "type": "bool",
                "internalType": "bool"
              },
              {
                "name": "startMonth",
                "type": "uint8",
                "internalType": "uint8"
              },
              {
                "name": "startWeek",
                "type": "uint8",
                "internalType": "uint8"
              },
              {
                "name": "startWeekday",
                "type": "uint8",
                "internalType": "uint8"
              },
              {
                "name": "startTime",
                "type": "uint32",
                "internalType": "uint32"
              },
              {
                "name": "endMonth",
                "type": "uint8",
                "internalType": "uint8"
              },
              {
                "name": "endWeek",
                "type": "uint8",
                "internalType": "uint8"
              },
              {
                "name": "endWeekday",
                "type": "uint8",
                "internalType": "uint8"
              },
              {
                "name": "endTime",
                "type": "uint32",
                "internalType": "uint32"
              }
            ]
          }
        ]
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "injectShortfall",
    "inputs": [
      {
        "name": "shortfallId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "amount",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "nonce",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "inviteMember",
    "inputs": [
      {
        "name": "candidate",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "proposedSubgroupId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "charterConsentHash",
        "type": "bytes32",
        "internalType": "bytes32"
      },
      {
        "name": "nonce",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "expiry",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "isCovered",
    "inputs": [
      {
        "name": "periodId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "memberId_",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "lastMonthPeriodId",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "lastSyncedAt",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "maintenanceProgress",
    "inputs": [],
    "outputs": [
      {
        "name": "jobId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "kind",
        "type": "uint8",
        "internalType": "uint8"
      },
      {
        "name": "phase",
        "type": "uint8",
        "internalType": "uint8"
      },
      {
        "name": "cursor",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "pending",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "active",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "memberCount",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint32",
        "internalType": "uint32"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "memberIdByKey",
    "inputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "memberInfo",
    "inputs": [
      {
        "name": "memberId_",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "tuple",
        "internalType": "struct TandaPay.Member",
        "components": [
          {
            "name": "key",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "subgroupId",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "status",
            "type": "uint8",
            "internalType": "enum TandaPay.MemberStatus"
          },
          {
            "name": "pendingSubgroupId",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "pendingPeriodId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "lastCoveredPeriodId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "savings",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "firstPaid",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "missedPeriods",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "admissionId",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "pledgeHash",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "pledgeRecorded",
            "type": "bool",
            "internalType": "bool"
          },
          {
            "name": "nonce",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "keyEpoch",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "memberPosition",
    "inputs": [
      {
        "name": "memberId_",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "tuple",
        "internalType": "struct TandaPay.MemberPosition",
        "components": [
          {
            "name": "status",
            "type": "uint8",
            "internalType": "enum TandaPay.MemberStatus"
          },
          {
            "name": "subgroupId",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "savings",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "requiredTopUp",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "held",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "queued",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "available",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "liveClaim",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "terminalClaim",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "terminalCredit",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "checkpointPeriodId",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "membershipAtCRSet",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "monthConfig",
    "inputs": [
      {
        "name": "monthIndex",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "stage1Start",
        "type": "uint64",
        "internalType": "uint64"
      },
      {
        "name": "start",
        "type": "uint64",
        "internalType": "uint64"
      },
      {
        "name": "end",
        "type": "uint64",
        "internalType": "uint64"
      },
      {
        "name": "stage3End",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "monthCount",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "nextAssignmentId",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "nextCRChangeId",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "nextClaimId",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "nextEmergencyId",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "nextHandoverId",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "nextPeriodId",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "nextRefundId",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "nextShortfallId",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "nominateEmergencySecretary",
    "inputs": [
      {
        "name": "periodId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "nomineeMemberId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "nonce",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "originalPremium",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "overlay",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint8",
        "internalType": "enum TandaPay.Overlay"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "payPremium",
    "inputs": [
      {
        "name": "periodId_",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "maxAmount",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "nonce",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "appSentAutopay",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "pendingCRChangeId",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "pendingEmergencyId",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "pendingHandoverId",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "pendingSteps",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "pendingTime",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "periodInfo",
    "inputs": [
      {
        "name": "periodId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "tuple",
        "internalType": "struct TandaPay.Period",
        "components": [
          {
            "name": "id",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "monthIndex",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "cr",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "balance",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "validN",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "validSubgroups",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "savingsOnly",
            "type": "bool",
            "internalType": "bool"
          },
          {
            "name": "s1Closed",
            "type": "bool",
            "internalType": "bool"
          },
          {
            "name": "s3Closed",
            "type": "bool",
            "internalType": "bool"
          },
          {
            "name": "settled",
            "type": "bool",
            "internalType": "bool"
          },
          {
            "name": "whitelistFrozen",
            "type": "bool",
            "internalType": "bool"
          },
          {
            "name": "claimSettled",
            "type": "bool",
            "internalType": "bool"
          },
          {
            "name": "coveredN",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "defectorCount",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "recoveryReset",
            "type": "bool",
            "internalType": "bool"
          },
          {
            "name": "claimReserved",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "paidCount",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "baseSum",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "finalizedWeight",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "eligibleAtOpen",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "basePremium",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "baseSnapshotSet",
            "type": "bool",
            "internalType": "bool"
          },
          {
            "name": "claimantCount",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "totalClaimantAwards",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "terminalProtected",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "premiumFreezeDeadline",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "premiumQuote",
    "inputs": [
      {
        "name": "memberId_",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "periodId_",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "base",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "replenishment",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "required",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "savingsOnly",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "quit",
    "inputs": [
      {
        "name": "periodId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "nonce",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "recordJoiningPledge",
    "inputs": [
      {
        "name": "admissionId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "pledgeHash",
        "type": "bytes32",
        "internalType": "bytes32"
      },
      {
        "name": "nonce",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "recoverFracture",
    "inputs": [
      {
        "name": "stablePeriodId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "recoveryWindow",
    "inputs": [],
    "outputs": [
      {
        "name": "periods",
        "type": "uint256[3]",
        "internalType": "uint256[3]"
      },
      {
        "name": "count",
        "type": "uint8",
        "internalType": "uint8"
      },
      {
        "name": "stable",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "epoch",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "epochStartPeriodId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "refundCount",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "refundInfo",
    "inputs": [
      {
        "name": "refundId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "tuple",
        "internalType": "struct TandaPay.Refund",
        "components": [
          {
            "name": "memberId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "sourcePeriodId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "amount",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "eligibleAt",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "status",
            "type": "uint8",
            "internalType": "enum TandaPay.RefundStatus"
          },
          {
            "name": "refundClass",
            "type": "uint8",
            "internalType": "enum TandaPay.Cause"
          }
        ]
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "refundQueuePosition",
    "inputs": [
      {
        "name": "refundId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint8",
        "internalType": "uint8"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "refundSweepProgress",
    "inputs": [],
    "outputs": [
      {
        "name": "cursor",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "due",
        "type": "bool",
        "internalType": "bool"
      },
      {
        "name": "active",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "removeMember",
    "inputs": [
      {
        "name": "memberId_",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "evidenceHash",
        "type": "bytes32",
        "internalType": "bytes32"
      },
      {
        "name": "nonce",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "requestSecretaryHandover",
    "inputs": [
      {
        "name": "nomineeMemberId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "nonce",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "respondToAssignment",
    "inputs": [
      {
        "name": "assignmentId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "accepted",
        "type": "bool",
        "internalType": "bool"
      },
      {
        "name": "nonce",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "savingsTarget",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "scheduleCRChange",
    "inputs": [
      {
        "name": "newCR",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "nonce",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "secretary",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "address"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "setAdvocate",
    "inputs": [
      {
        "name": "newAdvocate",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "nonce",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "deadline",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "setSecretarySuccessors",
    "inputs": [
      {
        "name": "ids",
        "type": "uint256[]",
        "internalType": "uint256[]"
      },
      {
        "name": "nonce",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "setSubgroupLeader",
    "inputs": [
      {
        "name": "subgroupId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "newLeaderMemberId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "nonce",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "deadline",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "shortfallCount",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "shortfallInfo",
    "inputs": [
      {
        "name": "shortfallId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "tuple",
        "internalType": "struct TandaPay.Shortfall",
        "components": [
          {
            "name": "escrowId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "amount",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "residual",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "deadline",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "cause",
            "type": "uint8",
            "internalType": "enum TandaPay.Cause"
          },
          {
            "name": "open",
            "type": "bool",
            "internalType": "bool"
          }
        ]
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "stablePeriodCount",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "strandedX",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "subgroupCount",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint32",
        "internalType": "uint32"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "subgroupInfo",
    "inputs": [
      {
        "name": "subgroupId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "tuple",
        "internalType": "struct TandaPay.Subgroup",
        "components": [
          {
            "name": "leaderId",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "inactiveSince",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "metadataHash",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "exists",
            "type": "bool",
            "internalType": "bool"
          }
        ]
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "successorAt",
    "inputs": [
      {
        "name": "index",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "successorCount",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "successors",
    "inputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "successorsVersion",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "sweepRefunds",
    "inputs": [],
    "outputs": [
      {
        "name": "cursor",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "paidCount",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "paidAmount",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "done",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "syncThrough",
    "inputs": [
      {
        "name": "throughTimestamp",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "syncTime",
    "inputs": [
      {
        "name": "maxSteps",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "complete",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "terminate",
    "inputs": [
      {
        "name": "triggerId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "terminationReason",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "timeZone",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "string",
        "internalType": "string"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "token",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "address"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "totalInflows",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "totalOutflows",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "whitelistClaim",
    "inputs": [
      {
        "name": "claimId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "evidenceVersion",
        "type": "uint32",
        "internalType": "uint32"
      },
      {
        "name": "reviewedBundleHash",
        "type": "bytes32",
        "internalType": "bytes32"
      },
      {
        "name": "reviewHash",
        "type": "bytes32",
        "internalType": "bytes32"
      },
      {
        "name": "writeupHash",
        "type": "bytes32",
        "internalType": "bytes32"
      },
      {
        "name": "leaderReviewHash",
        "type": "bytes32",
        "internalType": "bytes32"
      },
      {
        "name": "nonce",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "deadline",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "withdraw",
    "inputs": [],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "withdrawRefund",
    "inputs": [
      {
        "name": "refundIds",
        "type": "uint256[]",
        "internalType": "uint256[]"
      },
      {
        "name": "expectedTotal",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "event",
    "name": "Advanced",
    "inputs": [
      {
        "name": "jobId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "phase",
        "type": "uint8",
        "indexed": true,
        "internalType": "uint8"
      },
      {
        "name": "done",
        "type": "bool",
        "indexed": false,
        "internalType": "bool"
      },
      {
        "name": "pending",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "workUnits",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "AdvocateChanged",
    "inputs": [
      {
        "name": "oldAdvocate",
        "type": "address",
        "indexed": false,
        "internalType": "address"
      },
      {
        "name": "newAdvocate",
        "type": "address",
        "indexed": false,
        "internalType": "address"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "AssignmentAccepted",
    "inputs": [
      {
        "name": "assignmentId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "memberId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "fromSubgroupId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "toSubgroupId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "effectivePeriodId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "AssignmentApprovedByLeader",
    "inputs": [
      {
        "name": "assignmentId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "memberId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "fromSubgroupId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "toSubgroupId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "leaderMemberId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "approvalHash",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      },
      {
        "name": "deadline",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      },
      {
        "name": "effectivePeriodId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "AssignmentRejected",
    "inputs": [
      {
        "name": "assignmentId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "memberId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "reason",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "BootstrapActivated",
    "inputs": [
      {
        "name": "digest",
        "type": "bytes32",
        "indexed": true,
        "internalType": "bytes32"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "BootstrapCommitted",
    "inputs": [
      {
        "name": "digest",
        "type": "bytes32",
        "indexed": true,
        "internalType": "bytes32"
      },
      {
        "name": "founders",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      },
      {
        "name": "subgroups",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      },
      {
        "name": "successors",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      },
      {
        "name": "calendarMonths",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      },
      {
        "name": "totalPages",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "BootstrapPageApplied",
    "inputs": [
      {
        "name": "digest",
        "type": "bytes32",
        "indexed": true,
        "internalType": "bytes32"
      },
      {
        "name": "globalPageIndex",
        "type": "uint32",
        "indexed": true,
        "internalType": "uint32"
      },
      {
        "name": "section",
        "type": "uint8",
        "indexed": false,
        "internalType": "uint8"
      },
      {
        "name": "firstRecordIndex",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      },
      {
        "name": "recordCount",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "CRChangeCancelled",
    "inputs": [
      {
        "name": "changeId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "effectiveAt",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "CRChangeEffective",
    "inputs": [
      {
        "name": "changeId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "oldCR",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "newCR",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "membershipAtCRSet",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "originalPremium",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "savingsTarget",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "effectiveAt",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "CRChangeScheduled",
    "inputs": [
      {
        "name": "changeId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "oldCR",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "newCR",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "signedAt",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      },
      {
        "name": "effectiveAt",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      },
      {
        "name": "hasWhitelistedClaim",
        "type": "bool",
        "indexed": false,
        "internalType": "bool"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "CalendarMonthAppended",
    "inputs": [
      {
        "name": "monthIndex",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "stage1Start",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      },
      {
        "name": "start",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      },
      {
        "name": "end",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      },
      {
        "name": "stage3End",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "ClaimFiled",
    "inputs": [
      {
        "name": "claimId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "incidentPeriodId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "incidentAt",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      },
      {
        "name": "claimantIds",
        "type": "uint256[]",
        "indexed": false,
        "internalType": "uint256[]"
      },
      {
        "name": "evidenceHash",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      },
      {
        "name": "evidenceVersion",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      },
      {
        "name": "filingHash",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "ClaimFinalized",
    "inputs": [
      {
        "name": "fundingPeriodId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "claimIds",
        "type": "uint256[]",
        "indexed": false,
        "internalType": "uint256[]"
      },
      {
        "name": "memberId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "explicit",
        "type": "bool",
        "indexed": false,
        "internalType": "bool"
      },
      {
        "name": "reservedAmount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "ClaimFundingPeriodAssigned",
    "inputs": [
      {
        "name": "claimId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "fundingPeriodId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "filedAt",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "ClaimPaid",
    "inputs": [
      {
        "name": "fundingPeriodId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "claimantId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "award",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "escrowId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "terminationEntitlement",
        "type": "bool",
        "indexed": false,
        "internalType": "bool"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "ClaimSettlementCompleted",
    "inputs": [
      {
        "name": "fundingPeriodId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "totalAwards",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "ClaimVersionFrozen",
    "inputs": [
      {
        "name": "claimId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "evidenceVersion",
        "type": "uint32",
        "indexed": true,
        "internalType": "uint32"
      },
      {
        "name": "evidenceHash",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      },
      {
        "name": "filingHash",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "ClaimWhitelisted",
    "inputs": [
      {
        "name": "claimId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "incidentPeriodId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "whitelistPeriodId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "claimantIds",
        "type": "uint256[]",
        "indexed": false,
        "internalType": "uint256[]"
      },
      {
        "name": "evidenceHash",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      },
      {
        "name": "evidenceVersion",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      },
      {
        "name": "reviewHash",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      },
      {
        "name": "writeupHash",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      },
      {
        "name": "leaderReviewHash",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      },
      {
        "name": "whitelistSetCommitment",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "CommunityInitialized",
    "inputs": [
      {
        "name": "communityId",
        "type": "bytes32",
        "indexed": true,
        "internalType": "bytes32"
      },
      {
        "name": "charterHash",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      },
      {
        "name": "timeZone",
        "type": "string",
        "indexed": false,
        "internalType": "string"
      },
      {
        "name": "token",
        "type": "address",
        "indexed": false,
        "internalType": "address"
      },
      {
        "name": "initialCR",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "membershipAtCRSet",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "originalPremium",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "savingsTarget",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "firstInitPayment",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "secretary",
        "type": "address",
        "indexed": false,
        "internalType": "address"
      },
      {
        "name": "advocate",
        "type": "address",
        "indexed": false,
        "internalType": "address"
      },
      {
        "name": "deployerAgent",
        "type": "address",
        "indexed": false,
        "internalType": "address"
      },
      {
        "name": "successorMemberIds",
        "type": "uint256[]",
        "indexed": false,
        "internalType": "uint256[]"
      },
      {
        "name": "initialPeriodIds",
        "type": "uint256[]",
        "indexed": false,
        "internalType": "uint256[]"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "CommunityTerminated",
    "inputs": [
      {
        "name": "reason",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "shortfallId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "unmetEscrowId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "unmetAmount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "terminatedAt",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "CoverageActivated",
    "inputs": [
      {
        "name": "periodId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "memberIds",
        "type": "uint256[]",
        "indexed": false,
        "internalType": "uint256[]"
      },
      {
        "name": "escrowId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "EmergencySecretaryHandoffCompleted",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "nomineeMemberId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "nominatorMemberIds",
        "type": "uint256[]",
        "indexed": false,
        "internalType": "uint256[]"
      },
      {
        "name": "newSecretary",
        "type": "address",
        "indexed": false,
        "internalType": "address"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "EmergencySecretaryHandoffNominated",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "nomineeMemberId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "nominatorMemberId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "deadline",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "FractureEntered",
    "inputs": [
      {
        "name": "periodId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "defectorCount",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      },
      {
        "name": "denominator",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "FractureRecovered",
    "inputs": [
      {
        "name": "stablePeriodIds",
        "type": "uint256[]",
        "indexed": false,
        "internalType": "uint256[]"
      },
      {
        "name": "stableCount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "GracefulExitDeclared",
    "inputs": [
      {
        "name": "memberId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "finalPeriodId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "noticeTimestamp",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      },
      {
        "name": "effectiveAt",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "GracefulExitEffective",
    "inputs": [
      {
        "name": "memberId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "finalPeriodId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "outcome",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "HandoverExpired",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "nomineeMemberId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "newSecretary",
        "type": "address",
        "indexed": false,
        "internalType": "address"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "JoiningPledgeRecorded",
    "inputs": [
      {
        "name": "memberId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "pledgeHash",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      },
      {
        "name": "admissionId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "MaintenanceRequired",
    "inputs": [
      {
        "name": "jobId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "kind",
        "type": "uint8",
        "indexed": false,
        "internalType": "uint8"
      },
      {
        "name": "pending",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "MemberDefected",
    "inputs": [
      {
        "name": "memberId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "fundingPeriodId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "claimIds",
        "type": "uint256[]",
        "indexed": false,
        "internalType": "uint256[]"
      },
      {
        "name": "escrowRefund",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "savingsRefund",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "otherRefunds",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "totalPushed",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "oldSubgroupId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "fractureEvaluation",
        "type": "bool",
        "indexed": false,
        "internalType": "bool"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "MemberInvited",
    "inputs": [
      {
        "name": "memberId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "invitee",
        "type": "address",
        "indexed": false,
        "internalType": "address"
      },
      {
        "name": "proposedSubgroupId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "inviteNonce",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "expiry",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      },
      {
        "name": "charterConsentHash",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "MemberQuit",
    "inputs": [
      {
        "name": "memberId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "periodId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "reason",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      },
      {
        "name": "effectivePeriodId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "MemberRefundCredited",
    "inputs": [
      {
        "name": "memberId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "sourcePeriodId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "refundClass",
        "type": "uint8",
        "indexed": false,
        "internalType": "uint8"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "status",
        "type": "uint8",
        "indexed": false,
        "internalType": "enum TandaPay.RefundStatus"
      },
      {
        "name": "eligibleAt",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "MemberRemoved",
    "inputs": [
      {
        "name": "memberId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "advocate",
        "type": "address",
        "indexed": false,
        "internalType": "address"
      },
      {
        "name": "evidenceHash",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      },
      {
        "name": "effectivePeriodId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "MemberStatusChanged",
    "inputs": [
      {
        "name": "memberId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "periodId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "fromStatus",
        "type": "uint8",
        "indexed": false,
        "internalType": "enum TandaPay.MemberStatus"
      },
      {
        "name": "toStatus",
        "type": "uint8",
        "indexed": false,
        "internalType": "enum TandaPay.MemberStatus"
      },
      {
        "name": "reason",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "PeriodAdvanced",
    "inputs": [
      {
        "name": "completedPeriodId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "newPeriodId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "oldCurrentAsLastMonthId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "nextAsCurrentId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "newNextId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "PremiumPaid",
    "inputs": [
      {
        "name": "memberId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "periodId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "base",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "replenishment",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "externalAmount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "walletCredit",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "excessRefundId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "firstInit",
        "type": "bool",
        "indexed": false,
        "internalType": "bool"
      },
      {
        "name": "appSentAutopay",
        "type": "bool",
        "indexed": false,
        "internalType": "bool"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "PremiumWindowClosed",
    "inputs": [
      {
        "name": "periodId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "validSubgroupCount",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      },
      {
        "name": "validN",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "paidCount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "freezeDeadline",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "terminationTriggered",
        "type": "bool",
        "indexed": false,
        "internalType": "bool"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "RefundCredited",
    "inputs": [
      {
        "name": "refundId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "memberId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "sourcePeriodId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "refundClass",
        "type": "uint8",
        "indexed": false,
        "internalType": "uint8"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "status",
        "type": "uint8",
        "indexed": false,
        "internalType": "enum TandaPay.RefundStatus"
      },
      {
        "name": "holdReason",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      },
      {
        "name": "eligibleAt",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "RefundStatusChanged",
    "inputs": [
      {
        "name": "refundId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "fromStatus",
        "type": "uint8",
        "indexed": false,
        "internalType": "enum TandaPay.RefundStatus"
      },
      {
        "name": "toStatus",
        "type": "uint8",
        "indexed": false,
        "internalType": "enum TandaPay.RefundStatus"
      },
      {
        "name": "reason",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "RefundSweepProgress",
    "inputs": [
      {
        "name": "cursor",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "paidCount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "paidAmount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "done",
        "type": "bool",
        "indexed": false,
        "internalType": "bool"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "RefundSwept",
    "inputs": [
      {
        "name": "refundId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "memberId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "recipient",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "sourcePeriodId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "RefundWithdrawn",
    "inputs": [
      {
        "name": "memberId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "refundIds",
        "type": "uint256[]",
        "indexed": false,
        "internalType": "uint256[]"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "recipient",
        "type": "address",
        "indexed": false,
        "internalType": "address"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "SavingsCredited",
    "inputs": [
      {
        "name": "memberId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "periodId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "SavingsDebited",
    "inputs": [
      {
        "name": "shortfallId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "memberId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "balanceAfter",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "tier",
        "type": "uint8",
        "indexed": false,
        "internalType": "uint8"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "SecretaryHandoverRequested",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "nomineeMemberId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "deadline",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "SecretaryInjected",
    "inputs": [
      {
        "name": "shortfallId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "escrowId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "secretary",
        "type": "address",
        "indexed": false,
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "residualAfter",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "allCured",
        "type": "bool",
        "indexed": false,
        "internalType": "bool"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "SecretaryRoleAccepted",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "oldSecretary",
        "type": "address",
        "indexed": false,
        "internalType": "address"
      },
      {
        "name": "newSecretary",
        "type": "address",
        "indexed": false,
        "internalType": "address"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "SecretarySucceeded",
    "inputs": [
      {
        "name": "oldSecretary",
        "type": "address",
        "indexed": false,
        "internalType": "address"
      },
      {
        "name": "newSecretary",
        "type": "address",
        "indexed": false,
        "internalType": "address"
      },
      {
        "name": "triggerActionId",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      },
      {
        "name": "effectiveAt",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "SecretarySuccessorsSet",
    "inputs": [
      {
        "name": "successorMemberIds",
        "type": "uint256[]",
        "indexed": false,
        "internalType": "uint256[]"
      },
      {
        "name": "listVersion",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "ShortfallCreated",
    "inputs": [
      {
        "name": "shortfallId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "cause",
        "type": "uint8",
        "indexed": false,
        "internalType": "enum TandaPay.Cause"
      },
      {
        "name": "escrowId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "deadline",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "ShortfallCured",
    "inputs": [
      {
        "name": "shortfallId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "Stage1WindowOpened",
    "inputs": [
      {
        "name": "periodId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "eligibleAtOpen",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "basePremium",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "rosterCommitment",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "Stage3Closed",
    "inputs": [
      {
        "name": "fundingPeriodId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "awards",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "claimHaltDeadline",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "premiumFreezeDeadline",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "recoveryStableCount",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      },
      {
        "name": "validSubgroupCount",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      },
      {
        "name": "terminationTriggered",
        "type": "bool",
        "indexed": false,
        "internalType": "bool"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "SubgroupCreated",
    "inputs": [
      {
        "name": "subgroupId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "leaderMemberId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "metadataHash",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      },
      {
        "name": "effectivePeriodId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "SubgroupInvalidated",
    "inputs": [
      {
        "name": "subgroupId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "periodId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "paidCount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "paidInvalidMemberIds",
        "type": "uint256[]",
        "indexed": false,
        "internalType": "uint256[]"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "SubgroupLeaderChanged",
    "inputs": [
      {
        "name": "subgroupId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "oldLeaderMemberId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "newLeaderMemberId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "authority",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "TerminalCreditMaterialized",
    "inputs": [
      {
        "name": "memberId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "checkpointPeriodId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "TerminalWithdrawn",
    "inputs": [
      {
        "name": "memberId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "refunds",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "terminalCredit",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "total",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "recipient",
        "type": "address",
        "indexed": false,
        "internalType": "address"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "TimeSynchronized",
    "inputs": [
      {
        "name": "throughTimestamp",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      },
      {
        "name": "baseState",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      },
      {
        "name": "overlay",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      },
      {
        "name": "dueIds",
        "type": "uint256[]",
        "indexed": false,
        "internalType": "uint256[]"
      }
    ],
    "anonymous": false
  },
  {
    "type": "error",
    "name": "AlreadyDefected",
    "inputs": []
  },
  {
    "type": "error",
    "name": "AlreadyFinalized",
    "inputs": []
  },
  {
    "type": "error",
    "name": "AlreadyInitialized",
    "inputs": []
  },
  {
    "type": "error",
    "name": "AlreadyPaid",
    "inputs": []
  },
  {
    "type": "error",
    "name": "AlreadyPaidClaim",
    "inputs": []
  },
  {
    "type": "error",
    "name": "AlreadyWithdrawn",
    "inputs": []
  },
  {
    "type": "error",
    "name": "BadAddress",
    "inputs": []
  },
  {
    "type": "error",
    "name": "BadAmount",
    "inputs": []
  },
  {
    "type": "error",
    "name": "BadBootstrap",
    "inputs": []
  },
  {
    "type": "error",
    "name": "BadCalendar",
    "inputs": []
  },
  {
    "type": "error",
    "name": "BadToken",
    "inputs": []
  },
  {
    "type": "error",
    "name": "BootstrapAlreadyStarted",
    "inputs": []
  },
  {
    "type": "error",
    "name": "BootstrapIncomplete",
    "inputs": []
  },
  {
    "type": "error",
    "name": "BootstrapNotReady",
    "inputs": []
  },
  {
    "type": "error",
    "name": "BootstrapPageHash",
    "inputs": []
  },
  {
    "type": "error",
    "name": "BootstrapPageOrder",
    "inputs": []
  },
  {
    "type": "error",
    "name": "BootstrapWindow",
    "inputs": []
  },
  {
    "type": "error",
    "name": "CatchUpRequired",
    "inputs": []
  },
  {
    "type": "error",
    "name": "ClaimAmendmentNotAllowed",
    "inputs": []
  },
  {
    "type": "error",
    "name": "ClaimNotEligible",
    "inputs": []
  },
  {
    "type": "error",
    "name": "ClaimNotWhitelisted",
    "inputs": []
  },
  {
    "type": "error",
    "name": "ClaimantLimit",
    "inputs": []
  },
  {
    "type": "error",
    "name": "CommunityFull",
    "inputs": []
  },
  {
    "type": "error",
    "name": "ExpiredAuthorization",
    "inputs": []
  },
  {
    "type": "error",
    "name": "InvalidIncidentTime",
    "inputs": []
  },
  {
    "type": "error",
    "name": "InvalidJobState",
    "inputs": []
  },
  {
    "type": "error",
    "name": "InvalidSignature",
    "inputs": []
  },
  {
    "type": "error",
    "name": "InvalidSubgroupSize",
    "inputs": []
  },
  {
    "type": "error",
    "name": "LeaderApprovalRequired",
    "inputs": []
  },
  {
    "type": "error",
    "name": "LedgerInvariant",
    "inputs": []
  },
  {
    "type": "error",
    "name": "MaxAmountExceeded",
    "inputs": []
  },
  {
    "type": "error",
    "name": "NoEntitlement",
    "inputs": []
  },
  {
    "type": "error",
    "name": "NotAdmittedAtIncident",
    "inputs": []
  },
  {
    "type": "error",
    "name": "NotInitialized",
    "inputs": []
  },
  {
    "type": "error",
    "name": "NotMember",
    "inputs": []
  },
  {
    "type": "error",
    "name": "NothingDue",
    "inputs": []
  },
  {
    "type": "error",
    "name": "ReentrantCall",
    "inputs": []
  },
  {
    "type": "error",
    "name": "ShortfallOpen",
    "inputs": []
  },
  {
    "type": "error",
    "name": "StaleClaimVersion",
    "inputs": []
  },
  {
    "type": "error",
    "name": "StaleNonce",
    "inputs": []
  },
  {
    "type": "error",
    "name": "StateForbidden",
    "inputs": []
  },
  {
    "type": "error",
    "name": "TimeBehind",
    "inputs": []
  },
  {
    "type": "error",
    "name": "TokenCallFailed",
    "inputs": []
  },
  {
    "type": "error",
    "name": "TokenReturnedFalse",
    "inputs": []
  },
  {
    "type": "error",
    "name": "TransferFailed",
    "inputs": []
  },
  {
    "type": "error",
    "name": "Unauthorized",
    "inputs": []
  },
  {
    "type": "error",
    "name": "UseBoundedBootstrap",
    "inputs": []
  },
  {
    "type": "error",
    "name": "WindowClosed",
    "inputs": []
  },
  {
    "type": "error",
    "name": "WindowNotOpen",
    "inputs": []
  },
  {
    "type": "error",
    "name": "WrongBootstrapDigest",
    "inputs": []
  },
  {
    "type": "error",
    "name": "WrongClaimant",
    "inputs": []
  },
  {
    "type": "error",
    "name": "ZeroRefund",
    "inputs": []
  }
] as const;

export const erc20Abi = [
  { type: 'function', name: 'approve', stateMutability: 'nonpayable', inputs: [{ type: 'address' }, { type: 'uint256' }], outputs: [{ type: 'bool' }] },
  { type: 'function', name: 'allowance', stateMutability: 'view', inputs: [{ type: 'address' }, { type: 'address' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'balanceOf', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'decimals', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint8' }] },
  { type: 'function', name: 'symbol', stateMutability: 'view', inputs: [], outputs: [{ type: 'string' }] },
  { type: 'event', name: 'Transfer', stateMutability: 'event', inputs: [{ type: 'address', indexed: true }, { type: 'address', indexed: true }, { type: 'uint256' }] },
] as const;
export const tandaPayEvents = tandaPayAbi.filter(item => item.type === 'event');
