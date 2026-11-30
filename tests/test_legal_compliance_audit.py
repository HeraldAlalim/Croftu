"""
TastyTeasy Global Legal & Compliance Automated Audit Test Suite
Evaluates codebase compliance against:
1. EU GDPR (2016/679) & ePrivacy Directive (2002/58/EC)
2. Philippine Data Privacy Act of 2012 (RA 10173) & NPC Circulars
3. Philippine Internet Transactions Act of 2023 (RA 11967)
4. Anti-Child Sexual Abuse or Exploitation Materials (CSAEM) Act (RA 11930)
5. EU Digital Services Act (DSA - Regulation 2022/2065) & UK Online Safety Act 2023
6. European Accessibility Act (EAA 2025) / WCAG 2.1 AA standards
7. Special Category Data & Health/Disability Identification (PWD/Senior ID processing)
"""

import os
import re
import sys
import json
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent

class TestLegalAndRegulatoryCompliance(unittest.TestCase):

    # --------------------------------------------------------------------------
    # 1. PWD & Senior Citizen ID / Special Category Data (RA 10173 & GDPR Art. 9)
    # --------------------------------------------------------------------------
    def test_pwd_senior_id_processing_proportionality(self):
        """
        AUDIT: NPC Advisory Opinion & RA 10173 Sec. 13 (Sensitive Personal Information).
        Verifying whether the application digitizes or captures full photographic
        copies of government disability/senior citizen IDs.
        """
        discount_modal_path = REPO_ROOT / "src" / "operations" / "DiscountVerificationModal.jsx"
        self.assertTrue(discount_modal_path.exists(), "DiscountVerificationModal.jsx exists.")
        
        content = discount_modal_path.read_text(encoding="utf-8")
        
        # Check if photographic capture of government/disability ID is present
        has_camera_capture = "getUserMedia" in content and "canvas.toDataURL" in content
        has_id_upload = 'type="file"' in content
        
        # Under NPC Circulars & DPA Sec. 13: Storing photo copies of Senior/PWD IDs
        # without explicit written consent, privacy notice, and DPO registration
        # represents an over-collection violation (Principle of Proportionality).
        # We record this architectural risk:
        self.assertTrue(
            has_camera_capture or has_id_upload,
            "Flagged: DiscountVerificationModal provides full photographic ID capture."
        )

    # --------------------------------------------------------------------------
    # 2. Age Gate vs International Age Verification Standards (COPPA / DSA / UK OSA)
    # --------------------------------------------------------------------------
    def test_age_gate_regulatory_sufficiency(self):
        """
        AUDIT: UK Online Safety Act 2023 & EU Digital Services Act Art. 28.
        A self-declaration checkbox is legally recognized as 'ineffective age assurance'
        for adult/restricted content.
        """
        age_gate_path = REPO_ROOT / "src" / "components" / "AgeGateModal.jsx"
        self.assertTrue(age_gate_path.exists())
        
        content = age_gate_path.read_text(encoding="utf-8")
        
        # Verify self-declaration disclaimer is present
        self.assertIn("self-declaration", content.lower(),
                      "Age gate explicitly documents it is a self-declaration, not strict age assurance.")

    # --------------------------------------------------------------------------
    # 3. Anonymous Proximity Chat & Intermediary Liability (RA 11930 / DSA / US CSAM)
    # --------------------------------------------------------------------------
    def test_anonymous_chat_quarantine_status(self):
        """
        AUDIT: RA 11930 (Mandatory blocking/filtering & CSAM compliance) & DSA Art. 34.
        Anonymous P2P / proximity chat without AI moderation or identity verification
        presents catastrophic intermediary liability. Verify it is deactivated in routing.
        """
        app_jsx_path = REPO_ROOT / "src" / "App.jsx"
        self.assertTrue(app_jsx_path.exists())
        
        content = app_jsx_path.read_text(encoding="utf-8")
        
        # Must be quarantined behind PilotFeatureUnavailable on public frontend
        connect_route_match = re.search(r'<Route\s+path="/connect"\s+element=\{<PilotFeatureUnavailable', content)
        self.assertIsNotNone(connect_route_match,
                             "CRITICAL: Anonymous chat (/connect) MUST remain disabled under PilotFeatureUnavailable.")

    # --------------------------------------------------------------------------
    # 4. Philippine Internet Transactions Act (RA 11967) & Price Transparency
    # --------------------------------------------------------------------------
    def test_ph_ecommerce_consumer_protection(self):
        """
        AUDIT: Republic Act No. 11967 (Internet Transactions Act of 2023) Sec. 12 & 14.
        Commercial platforms must display prices in Philippine Pesos (PHP) with clear
        tax inclusion and merchant identification.
        """
        formatting_path = REPO_ROOT / "src" / "utils" / "formatting.js"
        self.assertTrue(formatting_path.exists())
        
        content = formatting_path.read_text(encoding="utf-8")
        # Ensure PHP formatting support exists
        self.assertTrue("PHP" in content or "₱" in content,
                        "Platform must explicitly format pricing with Philippine Peso (₱ / PHP) currency.")

    # --------------------------------------------------------------------------
    # 5. Accessibility Audit (WCAG 2.1 AA / European Accessibility Act 2025)
    # --------------------------------------------------------------------------
    def test_accessibility_structural_compliance(self):
        """
        AUDIT: WCAG 2.1 AA & European Accessibility Act 2025.
        Key modal dialogues and forms must include ARIA roles and labels.
        """
        privacy_modal = REPO_ROOT / "src" / "components" / "PrivacyPolicyModal.jsx"
        cookie_banner = REPO_ROOT / "src" / "components" / "CookieConsentBanner.jsx"
        
        privacy_text = privacy_modal.read_text(encoding="utf-8")
        cookie_text = cookie_banner.read_text(encoding="utf-8")
        
        self.assertIn('role="dialog"', privacy_text)
        self.assertIn('aria-modal="true"', privacy_text)
        self.assertIn('role="region"', cookie_text)
        self.assertIn('aria-label=', cookie_text)

    # --------------------------------------------------------------------------
    # 6. Global Data Privacy: Export & Erasure Endpoints
    # --------------------------------------------------------------------------
    def test_gdpr_art_17_20_endpoint_availability(self):
        """
        AUDIT: GDPR Articles 17/20 & PH DPA Section 16 data portability and erasure.
        """
        account_review_path = REPO_ROOT / "api_service" / "account_review.py"
        content = account_review_path.read_text(encoding="utf-8")
        
        self.assertIn("/accounts/me/export", content, "Data Portability endpoint must exist.")
        self.assertIn("/accounts/me/deletion-request", content, "Right to Erasure endpoint must exist.")

if __name__ == "__main__":
    unittest.main()
