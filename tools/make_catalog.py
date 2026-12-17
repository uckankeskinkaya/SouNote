# Ortak ders kataloğunu (app/src/main/assets/catalog.json) üretir.
# Haftalık güncelleme: Drive "Ingilizce calismalar" klasörünü listele, yeni dosyaları raw listesine ve uygun konuya ekle, çalıştır.
# Kullanım: python3 tools/make_catalog.py
import json
F = {}  # title -> (id, kind)
raw = """1NDnzxRuyb9rNNWfMUkX1ls4UugEHRm3t|PPT (Reading Strategies III- Pronoun Reference)|pptx
1VuSRCy-Cpk-j1AckI4oELUsp2U5U5c1i|PPT (Vocabulary - So What Do You Study)|pptx
1IOzRZxl7kWKB8k0I8GRaLhFUORmU7s8K|Reading practice|pdf
1s8UchG_rfp8vsoVz8Vvzbftx7AaA_zJc|Opinion essay peer evaluation checklist|docx
1kMuFR99gekyniwUVy6Z3qG_yLdxSGJXX|Relative clauses context|pdf
1c-C_lOjDPiy5E3kjmW4Ykw72sYkUaGW_|Relative clauses context (Word)|docx
1LZt5GhZ8G1Z4D0S0rcpGS0XdwOM-rtrX|Present Perfect Simple vs Present Perfect Progressive|docx
13yxe2AvpNjT1QpD3C6Px0RzS8cNc2zUZ|TELL ME MORE (Perfect speaking)|pdf
1nW5e-cO0DiRfwcCSlR4L-jKH7GrfC77v|Past simple vs present perfect|pdf
1QbEzUBlpn2wfIPVu3hG7a0wJFkUeGiMS|Simple vs progressive chart|docx
1SaLEtFVfkI1BkDzEZlDaJrnqxf9BveCg|Gerund / infinitive verbs list|pdf
19jAxggsC5gJmPSd6rTHxG_n5z6SZCVdo|Past perfect vs past simple exercises|pdf
1aXGA276luSearT_kQ3N7y6Yqvl2FPjlr|Narrative tenses|pdf
1A8I5xcHPunn6rv3E_LLLNfKa2j_BXiaM|Knowing a word|pptx
1uaaQqmrPAHVg7dctN2lvIz3eQF_l07_h|Why does Japan work so hard (video)|video
178GE6sEqTvkRt4OPBGrjCjWSu2m3uFG_|Stative verbs|docx
18GnLbVfnqglCJOa5RN0-tGD_7POwxXL4|PPT (Necessity, Obligation, Permission)|pptx
1DvFvEcJ7wuxyR_mAavKdBmu6BladwkyK|HANDOUT (Reading) 2|pdf
1QLiMlgvNJU5mKqZ6BNQWGaBixiTkNuUZ|WRITING HANDOUT (Sample Opinion Essays)|pdf
1Asum7vpcwyhmg3uXSGqlEHn3XmXzAnc0|ACTIVITY HANDOUT (Necessity, Obligation, Permission)|pdf
1UlfvBdR1uffoTKis29FO3fwj1kkVXX8S|INTEGRATED HANDOUT (Work Life)|pdf
1Rt9SayzcAfkSa25gJV-PKEyEd9e47sSt|HANDOUT (Vocabulary)|pdf
1mVghXEmvIUepkosxNDXvdvDnKqHN9Bec|WRITING HANDOUT (Opinion Essay) Practice I|pdf
15sIiDUTPpTbeL_OC_ULszgqV_d_lESD2|PPT (Conditional Structures)|pptx
1UKgjhsxZa-mwGIkBtUUhR8A1BBQX-ifr|HANDOUT 2 (Rewrite Conditional Structures)|pdf
1fpeQckh3OgMXMcPHeo7X5KqjKNxrBVX3|HANDOUT 1 (Conditional Structures)|pdf
12OGxdDpVOxCltlWX4WIn0JoAcIcaHFHH|HANDOUT (Vocabulary B1+ U3A)|pdf
18qqY69R8-_MzMe55C0hE-6NUZpKNEcJu|ACTIVITY HANDOUT (Present Perfect Continuous board game)|pdf
1RqEh14Pf4V2MxzMk9VMFyLYEFtwYcH5K|HANDOUT (Vocabulary and How to)|pdf
1cfNqFDQf88hJ9GtF6YQHYtvtjRZAT7H1|HANDOUT (Verb Patterns)|pdf
19FARQZFfOGOUxlLbsgGhyo2SlXiRlVbv|HANDOUT 2 (Narrative Tenses - Rewrite)|pdf
1z0hnttun7uK0lxngfKoU6FJtyztzY-jl|HANDOUT (Reading)|pdf
1vw-gAUFCWDxYUW-ARF9HvrnE6Ctzi99h|HANDOUT 1 (Narrative Tenses)|pdf
1G-u3OSbBg-oCOabj8IrSigtIDuEIgU4-|HANDOUT (Relative Clauses - Rewrite)|pdf
1qOJI2tjA68RE-9fe9c4uxw8MwmAqF-79|HANDOUT (Vocabulary 2A B)|pdf
1XQJTKOzd7yHErfJDtZuXIhw_g87EF6en|HANDOUT (Vocabulary B1+ U1A)|pdf
1FfLvcPj1FU2s9H4ogZYauewNoGmg5sLU|HANDOUT (Vocabulary B1+ U2D)|pdf
1SYSkf2Y_iTIBXhVGGs-eeVztSf0EOsFL|HANDOUT (Vocabulary How to Activity B1+ U2C)|pdf
1FRV0clrmOnAcPE9rtMbFHSAjbC1qtKPt|ACTIVITY HANDOUT 1 (Verb Patterns)|pdf
1TZ8I2SZQitw-eWcftwQVnMpJShibRybs|HANDOUT (Present Perfect, Present Perfect Continuous, Past Simple)|pdf
1cuI_rOkoz63rETncgvVguChR0KqCg7NU|ACTIVITY HANDOUT 2 (Verb Patterns)|pdf
1ZLZSx09BVUPuWmy-LI_jb93Ym2YKrC01|ACTIVITY HANDOUT (Relative Clauses board game)|pdf
1OtEPyJaPXnaR9w_wvpXgg8WKDhZWeyL8|ACTIVITY HANDOUT (Video)|pdf
1ct4nmT5QlK-7T4DWClU82BNs5-KKj1lG|ACTIVITY HANDOUT (The University of the Future)|pdf
1fTyQw7bA_uS3d-OdN6qpvEnPxgbLiqk0|L4 Quiz 1 özet kağıdı|pdf
1pGj32tqSGoQ4TIq8DDcCBrgJ3MoLJbc4|PPT SPEAKING (Talking about Yourself)|pptx
17s_izwe8xz880uEz-C8agQ45pj2CJUGY|PPT SPEAKING (The Mic is Yours)|pptx
1gP6ozCIo1QBWGNl9rcgbdnTIra9anRRT|PPT (Using AI to Learn English)|pptx
1BJkYGnD5kDW8cdNZTm8AxILKPcsYread|PPT SPEAKING (Learning)|pptx
1a6rxpbgYHlWfIyP8hOPNEfGz0cHZStqf|PPT (Group Project: Our Class Our Story)|pptx
1GxsUITQQbwG84gLK3bYAdIN9cvzDEKNX|PPT (Haftalık Ders Programı ve İçeriği)|pptx
11eGwGk0WCJa87pTNAv-TIR3DxRsloxku|WRITING HANDOUT (Points to Notice)|pdf
1stTHvWIB4TpL3kxI1nI0CpCNpIg9EOuG|WRITING HANDOUT (Concluding Paragraph)|pdf
1zL-Tyf42X-RPoUzlead8Sz_FqNyoqw4D|WRITING HANDOUT (Body Paragraphs)|pdf
1nUH6_w6YDrYSraQ43d84D8ZOYJT_Hy7O|WRITING HANDOUT (Introductory Paragraph)|pdf
1_9JhHQsR0xzMDlZ5A4Y4SgO0Z4VerCfZ|INTEGRATED HANDOUT (Big Changes in History)|pdf
1IHA02eMFtq3GZqW48k2ouvorxF8qNIeB|PPT SPEAKING (Pet Hates)|pptx
1sj-tkS1uZ6oVvTSYo5m5L7_GIyIPWYcY|PPT (Reading Strategies II - Topic, Main Ideas, Supporting Details)|pptx
1SBDT-c46y4686M3W35oKnAFquHG8qXX4|PPT (Reading Strategies I - Introduction)|pptx
1N2MLZSfpH2x5ZAjMhBnQdBukmRqeEl3d|PPT (V-ing / to infinitive with Relative Clauses)|pptx
1TXOhEumYaWnhRKCxRUpLJDW90DShD0rD|PPT (Relative Clauses)|pptx
15AphUXD7sQD2ObTBvmT5oUwykRFNeAAI|WRITING HANDOUT (Opinion Essay Linkers)|pdf
1x6WomYu8ZQEZnMB2z93cv3WHAyBW129m|PPT SPEAKING (Habits)|pptx
15yJsxyWNouJK1YDmcB7YFPVYO_rovyzr|INTEGRATED HANDOUT (Habits)|pdf
13z-hdjarPJrzeFbP0_qGgOE8hLbl3uUe|Video (Activity)|video
18c9r8CQhZS4ZaVvNHQRzm6eVgEW8Fsug|INTEGRATED HANDOUT (The New Normal)|pdf
13LGwFhGdaBz6gQkLteBwpdHPvURQ7_JX|PPT (Present Perfect Continuous)|pptx
1Gg_kW-o8pFEe93vi79b__oyP7phwgwYZ|Video 2 - Hoarder Denise's House Tour|video
1cYE7L6dB7A74dHvXjFfHXGwGNL3BHhQb|Video 1 - The Hoarding Habit|video
1I0SQEbWuhXFD8Sdp1mzfyop_7Z6xzbcO|PPT (except for, apart from, not even)|pptx
1l8Yow9IGSUcqS_D7xQa98GknSxtWLkaj|INTEGRATED HANDOUT (The Hoarding Habit)|pdf
1g1ls0o6_FOSA_Vfn3ABtJ9ZWuxKLQXWd|PPT (Verb Patterns)|pptx
18hQkuiQ9V2Ha05t4dSWOLFAPJTj6_VkK|PPT (From Opinion Paragraph to Opinion Essay)|pptx
1lVmyOZtMdQ_0tyQpEUjZNQq7lOzt6qKi|WRITING HANDOUT (From Opinion Paragraph to Opinion Essay)|pdf
1p8rd01O3PjbeXqeWiYvTlnz6hkL3yyiR|Activity handout video|video
12XEaPoG-DC7c3ToyWE9_7hC733RIp1QD|REVISION HANDOUT (B1)|pdf
1zYt2XUdXQ2-U61wwm3-FyeWMKXp5tYVe|INTEGRATED HANDOUT (The Algorithm Knows You)|pdf
1hTGR11zxLHgN1i9BmS5LacfgrXeRxeHk|PPT WRITING (Sample Opinion Essays)|pptx
1yYZ9df3kBHk1FEdp9S5prjgRjur9sh2I|PPT (From University to the Office)|pptx
1l-jweFW3QchWIkE9jIqrzGW1ErpEpCC2|PPT SPEAKING (Work Life)|pptx
1ofKtAlr9IWtDtIMln3O7PksihHQmgKXL|PPT (Listening Strategies I - Introduction)|pptx
1v1QyueMgQW6cbB3j4jMu18mSmbfpott8|L4 Quiz 1 Grammar çalışma kağıdı|docx
1pX5oJG6QAipxCETROpZ_-PM95qoVIBjg|L4 Quiz 1 deneme testi|html
1kfuX96jLbPRLR2Ns3Tf-i_cRIN_Bm8lG|PPT (Presentation Skills I)|pptx
1TWJ6miiyhAYiMHnzOSNCklz1Gou2hF0-|PPT (Opinion Essay)|pptx
1lEZ83bmImXFIsv3vx2SGovsN4D_qgmYc|PPT Reading Strategies IV (Inferring Unknown Words)|pptx
1tgGpkvjBL22AA7kyOxdSbt1L6C1IASxW|PPT SPEAKING (Expressing Preferences)|pptx
1D_8VVG1tIzjuYWYlM7bjF5UH-ZEEe1p4|PPT (Expressing Preferences)|pptx
1Nn2kF4m9EIp4N2McKDeEAH8MHI3NvkY2|PPT (Expressing Preferences) (PDF)|pdf
13gACBrasXEtBJ-Z98w8R_8a2Ht9NTKl-|PPT (Opinion Essay) (PDF)|pdf
1Oxdtz42M0rQx5aF8hLdzYblhkbHNdhjr|PPT (Presentation Skills I) (PDF)|pdf
1yFHYG_LVGTwJ1Jp3omZaZ_WYZQW_spu-|PPT Reading Strategies IV (Inferring Unknown Words) (PDF)|pdf
1lHUTFnruClxDL7YlZtcsqGj0dhHpvKLL|PPT SPEAKING (Expressing Preferences) (PDF)|pdf
1Vk3XO0zRl85QRTRt4YrgPaGJCEMoh4cO|ACTIVITY HANDOUT (Expressing Preferences)|pdf
1AmJG1ULq4_6CGGYxiBDJ1YjydljzngxT|WORKSHEET (Prefer, Would Prefer, Would Rather)|pdf
18KvlJWxo_2B6HSh1GHosJVYojqw9yC1X|ACTIVITY HANDOUT (Role Play Job Interview)|pdf
1oGHm4_U_pq3mqkgrhPZsmwRV0jYjy2mU|HANDOUT (Inferring Unknown Words)|pdf
1IV4iH5figb3pxUhRK13hiw0HHHU4ihcC|HANDOUT (Listening Strategies II)|pdf
1Pk8l-46OZ1YvQgfohMf65Qr-Nw7Yt-1s|HANDOUT (Vocabulary How To B1+ 3C)|pdf
11jmuk-sELqXbyPIuN36fuP3losypVWQI|HANDOUT (Vocabulary and Grammar B1+ U3D)|pdf
1xbEcGw9vJ2PiF65Mo46mMVv_WD0-ACPu|INTEGRATED HANDOUT (Teamwork)|pdf
1n4a64sKTh7vHMbs5gX1bhJhb1XTvEPil|L4 Fall Week 6 Program|pdf
1ur5rNXi1noozH40uaWjrCB1BxabS534d|PPT (Listening Strategies II)|pdf
1nCgb4uvRBz43bFH9YQfgrArGDlm_GVJP|Listening 1 - Sounds for a Tiny Dragon|audio
1V96DE_FYSk7Emzax3gPFBlhHSD92iVgK|Listening 2 - Spoilers in the Group Chat|audio
1scYclhMO6zHiSFu2mLA6NbW-UBMwClyP|Self Study Handout Answer Key|pdf
1gv8txxHdzxcrCuGGvuT-yHj-2I8C6qGQ|WRITING HANDOUT (Opinion Essay) PRACTICE III|pdf
1aSfxz0PcRxhYGrun_h3w608zVNvdBrhN|Knowing a word (PDF)|pdf
1FjBID3N5v8JRexeJPx9AAbHBXngw7pvi|L4 Quiz 1 Grammar çalışma kağıdı (PDF)|pdf
1aPw4RJygucrK3h1btfxIveofp8D69fft|Opinion essay peer evaluation checklist (PDF)|pdf
1hsO9mk8RFsPp9-ac_grvhC-1oXwBK-BV|PPT (Conditional Structures) (PDF)|pdf
1iNLtWxPzjNfoLdve0CRUOPMJluPvcDIR|PPT (except for, apart from, not even) (PDF)|pdf
1nvsqDLaSBy4ZOAPsln4phr2pJnfGCwDC|PPT (From Opinion Paragraph to Opinion Essay) (PDF)|pdf
1zjCVMCz595AJOSPP3Nzwam6aFbm52vPl|PPT (From University to the Office) (PDF)|pdf
1UHtmGBilovAd2A4DhC9GM9i8LXORtMnG|PPT (Group Project: Our Class Our Story) (PDF)|pdf
1zPlpa2yJxssRc-kcNZ89-3UkfEimFdH2|PPT (Haftalık Ders Programı ve İçeriği) (PDF)|pdf
1ZI56KFHzZRzPwldpYP1hE310_GNAea8s|PPT (Listening Strategies I - Introduction) (PDF)|pdf
1FZrGiFfTN2355eG_ccvK75V4XtPgMX1X|PPT (Necessity, Obligation, Permission) (PDF)|pdf
1c4G-UDrjDc89ngnAHNPl7BaMWzigWaYl|PPT (Present Perfect Continuous) (PDF)|pdf
1lQ8gdMMW9CckUoBhpY1HHVdd9Un57Q7P|PPT (Reading Strategies III- Pronoun Reference) (PDF)|pdf
1oBekd85vAr3YISnA4sKiZt5R3f44ppqF|PPT (Reading Strategies I - Introduction) (PDF)|pdf
1miOUWg-BfFz7dc8U1ICfomPYjyRrD4oR|PPT (Reading Strategies II - Topic, Main Ideas, Supporting Details) (PDF)|pdf
1L2-7bWMFw7RYQVF8EacLcSarCLZbQv0v|PPT (Relative Clauses) (PDF)|pdf
1ucBjkP06OXVau2js-so8h5JGLHkGT11B|PPT SPEAKING (Habits) (PDF)|pdf
1L8GqsQFXTx8KLz32Izws62bP4-4ARkpf|PPT SPEAKING (Learning) (PDF)|pdf
1L1DcTlt4n11Ilbh1zPFF5wcQWSttsdVx|PPT SPEAKING (Pet Hates) (PDF)|pdf
14CCc7DYsOUuWbDNYsEgVlWL7Bldeh8pN|PPT SPEAKING (Talking about Yourself) (PDF)|pdf
1nyVAt_AN6A46nSRLfHD6iVnGNydPOgxC|PPT SPEAKING (The Mic is Yours) (PDF)|pdf
1LOFWX7CIH-Vn_4pfEo-7Af4bfO2kCDrZ|PPT SPEAKING (Work Life) (PDF)|pdf
1ts8XVUjvN0P1cS4Vq2v45kbFO7sxnWko|PPT (Using AI to Learn English) (PDF)|pdf
1SrDEM9KBQmVvlZc6yrglyScS5c3-24al|PPT (Verb Patterns) (PDF)|pdf
1dbl-xdqVWK-9MVafLExFU7LzAdyfTrqn|PPT (V-ing / to infinitive with Relative Clauses) (PDF)|pdf
1BOuGnAQpQvIOzU9txVCt03H03pOf0LII|PPT (Vocabulary - So What Do You Study) (PDF)|pdf
1Z9dx4cSYAG8IF_kz73JZ-SwtbBN-00Eo|PPT WRITING (Sample Opinion Essays) (PDF)|pdf
147bFr7hPuJXsliOAv2iwNe6xprHE6Qx_|Present Perfect Simple vs Present Perfect Progressive (PDF)|pdf
1oeX4-tvImTs3zrp0gUXBK3CxRYsFQ7BT|Relative clauses context (Word) (PDF)|pdf
1TIb3rCGuSNO1ZDqtppV3MP9m4N4weKp4|Simple vs progressive chart (PDF)|pdf
1DOXnFV5i8A1YlaUrhYLf2XCKWRFayXeU|Stative verbs (PDF)|pdf
1lHOceQ9f4BPoLfd5nZGyd0YAI0NF_hao|PPT (Past Plans and Intentions)|pptx
10UqfJ1-dv060bNiPiLrbh52qxe2DLuN0|PPT (Past Plans and Intentions) (PDF)|pdf
1qU30BHQ--bilcGRbaetPCVuMbo_U__PB|HANDOUT (Past Plans Intentions)|pdf
1xh2IvuhhBP4cateLuodbay2zBmys_TsX|WORKSHEET (Past Plans and Intentions)|pdf
1dtLBCJBvV8z_mbKRw-lc1qlmzjIkD6QV|Follow up Questions|pdf
1z0PKuhYhPS0qgQFKG3RQr5RbHB7YmrpB|PPT SPEAKING (A Truth A Lie)|pptx
1ICJt867hXqaCgx1T9IT65wTKOQ2z4GI4|PPT SPEAKING (A Truth A Lie) (PDF)|pdf
1L9ZuiMrHIRUHiPbgFye2-YRcdsRWRgAU|HANDOUT (Vocabulary B1+ U4A)|pdf
1hfARBcldVOFV6AucE-lhdJqvHkaSqDrF|PPT (Listening Strategies III)|pptx
1C0m7-WPFr21tLkH_q_p_eklYXhOsRwjB|PPT (Listening Strategies III) (PDF)|pdf
1wZikz07OXqFpprwT9cFggKFE1EdPtVN1|Listening Strategies III - Track 1|video
1vthK7ds_iw56wCKJLEdQHIF0J8XIeQDP|Listening Strategies III - Track 2|audio
1_EBM8Hu3ufe2msrFwuRd6_ue1JqdG8Gk|Listening Strategies III - Track 3|audio
1a3GWGYeXVKqPd8sZm7AJvsmGepgdrm0t|INTEGRATED HANDOUT (Strange Stories and the Facts Behind Them)|pdf
1jGisUzqY-6SBQSlxkuMaxhmvyJa4jj-P|PPT (Indirect and Negative Questions)|pptx
1yx90AwhXuNp2nIx3pbtQuuKy9ZDZs6rF|PPT (Indirect and Negative Questions) (PDF)|pdf
1GQumDKGu-dlOVS6y5rsq_o9Yf-rLAXj7|HANDOUT 1 (Indirect and Negative Questions)|pdf
1zXaJ4IW0juD3EF1TQVHHXAVUWZBvuXWW|HANDOUT 2 (Rewrite Indirect Negative Questions)|pdf
1csurgYEiOpUqVeqGdaNE1XWTd-pUh6ms|HANDOUT (Vocabulary B1+ U4B)|pdf
1a-m3f_2A3Fn2_iRSRaiHWcHJm7O2DfQh|PPT (Presentation Skills II - Organizing Content, Presentation Tools)|pptx
169LUQR0FdERKASZCDXbk8PkY1mSGhs6H|PPT (Presentation Skills II - Organizing Content, Presentation Tools) (PDF)|pdf
1dDyifrwC2pko9z-y_BREi5XK1B6ZyF0v|HANDOUT (Reading - Making a Movie)|pdf
1S3tp9fz-vbr79ZZkTudns-BKZwOdP7LT|HANDOUT (Vocabulary How To B1+ U4C)|pdf
1yriYrl6S__T2A8mJOAA-WhcN3hOd0BZz|PPT SPEAKING (Film Making)|pptx
1MV4KoYKuSAR_yt9agY0kAYSlfxbDKVN6|PPT SPEAKING (Film Making) (PDF)|pdf
1csHuu6-gGUF8Gad8NwRZ1HHDy9AL-KQL|HANDOUT (Vocabulary B1+ U4D)|pdf
1QmmzuclubrfcAhBvDNIj7xIBMJSp-uiY|GREAT HIP HOP HOAX (Reading)|pdf
1C9-qUNmfCoLW8da1A6cq3mmFxRc_vSXK|Self Study Handout (Hafta 7)|pdf
19nJwe9Ouhh2v-kwmaY8Sq5mlKVpa6Cwa|Self Study Handout Answer Key (Hafta 7)|pdf
1VI-BhNMX9plizyv4k2MnRy8Cr9cahAJg|Self Study Handout Listening Track (Hafta 7)|audio
1I2nGrxP9G8BMKGydtO3niiBV5wFvhe1C|PPT (Comparative and Superlative Structures)|pptx
1IOB34WSw6z7c22og6n8B7Y0HO9u5-M9o|PPT (Comparative and Superlative Structures) (PDF)|pdf
1xmEHrmJ8Huse3EIeqVBmqFNHIRK9uwp3|HANDOUT 1 (Comparative and Superlative Structures)|pdf
1viMn_Fscu0IWeYQUCivVaFiv3fxvrsuW|HANDOUT 2 (Grammar B1+ U5A U5B)|pdf
1jHAm5TII3gJyNv1Z1V7s-RuBgv1FHxQ9|ACTIVITY HANDOUT (Comparative Structures)|pdf
12vPTvKdwl_5czsY032z3lbo8EcPaEGBm|PPT (Clauses of Purpose)|pptx
1oxI50_bqU8uBWx7qYIGTZ0oxyYDg10HZ|PPT (Clauses of Purpose) (PDF)|pdf
1S7C0iXsDMU-0aky3XyUPkDDNBX2OMIBN|HANDOUT 1 (Clauses of Purpose)|pdf
16gLG2456890hnNoDNpUBxxD2fXPmKMpA|HANDOUT 2 (Rewrite Clauses of Purpose)|pdf
1EORJZlzqus5tIpQUYHYg-eOXkMg-ZtqY|WORKSHEET (Clauses of Purpose)|pdf
1sFXLVARL1QfN5qsyQGCK5-A8JPSXIPfV|HANDOUT (Vocabulary B1+ U5A U5B)|pdf
1hI5hMly2u89hC6Gh5m7niTum6eMpU6-j|HANDOUT (Vocabulary Review Units 1-5)|pdf
1Vj9nMeUDp1INYbrSiz1rIzxAaJW0HWA0|INTEGRATED HANDOUT (Consumption)|pdf
1h2Pfzc0r-ox2LLiSOuEYshJ_NUDIlBoR|Inside the Mind of a Gen Z Consumer (video)|video
1srE0nWdTyY4CmV-NEfqbRYnKsA6sDHcp|Consumption - Listening Track 1|audio
1XChX52xy5tTwWvVQATZQPsvFRXa1GStB|Consumption - Listening Track 2|audio
1MyKfCy3TitGf_Q0EMvGkTC5gKF6EtOhf|Consumption - Listening Track 3|audio
1BpTrs0YOkQoLufo6J6uhfRiyP5P96nh2|Consumption - Listening Track 4|audio
1hNBs99_5GNPdp3hIFfx_tHCV5hlDlbZV|PPT SPEAKING (Consumption Habits)|pptx
1QXGuUl-sz732Cgg7kBXEjI930n7zYCqm|PPT SPEAKING (Consumption Habits) (PDF)|pdf
1DLiDLTN2kem41nVM7HhB-B3q1yNRW8uB|SPEAKING - Follow-up questions|pdf
1unT8OrBtrv0phOAbGVcHR9VtWJXAbFAB|Citing Sources in a Presentation (Instruction)|pptx
1K7cfgqA8gXiV9P5cVh8gVU5jSm04ynqz|Citing Sources in a Presentation (Instruction) (PDF)|pdf
1Zx8wXCKUBH0Znrpe2oqwTLZNO7IncZeM|Citing Sources in a Presentation (Practice)|pdf
1KIKRb_H08sm_JAOhMxZiTHssOSkBGpvk|Citing Sources Listening|audio
1ttQceVzBEoU0s8m81MW-awBBDKELTU_-|REVISION HANDOUT FOR PROGRESS TEST|pdf
1g7aGIl5_TPJbIJpTSaeVpJq4n8v2LREF|Self Study Handout (Hafta 8)|pdf
1s2qLWvscU8ar7haq78uBjc8LTz8Ps8ws|Self Study Handout Answer Key (Hafta 8)|pdf
1-BlCg5ar6kjYMfJt_B86nVh0mDD-uAbu|Self Study Handout Listening Track (Hafta 8)|audio
15_0SEp2A_5_dBYg6h6TKgBxj1MB63I3C|PPT (Presentation Skills IV - Final Review)|pptx
1ekdKvIn2wzhbTjdx-WZjgAYxgxN6q5bT|PPT (Presentation Skills IV - Final Review) (PDF)|pdf
1OdNMvOt2aIdyFfSObszpspJ9ABXqyI17|Presentation Rating Scale|pdf
1RPVg3uGoeqhgxE43H3PRerTFgtKPxg_9|PPT (Effective Presenters and Listeners)|pptx
1cE3elk2c7ByoYeHBHzgxRn8S3QvwTTQo|PPT (Effective Presenters and Listeners) (PDF)|pdf
15f5IeiwUJDdZt8TRWLQewQ3RExyXB12b|PPT LISTENING & SPEAKING (Online Advertisement)|pptx
1S2Z5rci8m_UlCLgn3eIdW6hBLpW2712e|PPT LISTENING & SPEAKING (Online Advertisement) (PDF)|pdf
1Pjc_MGk7cQ1Y54DLjatERXGX8KBLnK5a|HANDOUT LISTENING & SPEAKING (Online Advertisement)|pdf
1EiZI3SwNBpTYdP1uYfpbl68yuxBYBZZq|Online Advertisement - Listening (Lecture)|audio
1TbtcUfYtMBW91YQsMFftIVZkGBacH1wz|Online Ads (video)|video
1CEIMafU4RjJVYdbcVnh_lVnFPTUpDA72|HANDOUT (Vocabulary How To B1+ U5C)|pdf
1HyptF8nuQ4UT_I0eZYhsQfB3V_ipdrar|INTEGRATED HANDOUT (The Consumer Trap)|pdf
1txwIDG8_-K2qjaYq1lQ_8n7OqsNsdBUn|PPT (Causatives)|pptx
19JIt2i-kw3E1NfMfaPidqwlm7U6Q_h8h|PPT (Causatives) (PDF)|pdf
1XfTsqRx0weeH_SHmpg56voRmC8HC8IFv|HANDOUT 1 (Causatives - Rewrite)|pdf
1_K9-CN2wp4yuOu0rXqSPTA8vrD7qcxKZ|HANDOUT 2 (Grammar B1+ U5D)|pdf
1aVl0YrblKsymNmpmYAoixBp9RJGxf4cU|ACTIVITY HANDOUT (Causatives)|pdf
1V7LX4bAIXUGxKODULCKbJ-nPiPKjHVeN|PPT (Listening Strategies IV - Note Taking)|pptx
1_E1slN5LE242j1FhzujBTHVdkJUKge0e|PPT (Listening Strategies IV - Note Taking) (PDF)|pdf
1hozIDCXMxSaA_PuwlaFZU4o2pk72olkT|HANDOUT (Listening Note Taking)|pdf
1AOCGy9Khh2Ohffl6OeO9P-ch8UvujUgt|Listening Note Taking - Track 1 (Third Culture Kids)|audio
19cvC6mD8ya75OXvA--IH68akkThg3xaY|Listening Note Taking - Track 2 (Video Games)|audio
1Logd-NSEqGTj_gL19QSj3Zjbvi1IqaJa|PPT SPEAKING (Agatha Christie)|pptx
11miqrP5JJHEdqPge_bGol1qqhCJKD4bz|PPT SPEAKING (Agatha Christie) (PDF)|pdf
18pSx_tQe388pnVU4milcWoWlFFobu6Zb|HANDOUT (Reading - Agatha Christie)|pdf
1XhJkotQmAErv0ndJp4MVS_oa9dcXl9aK|Agatha Christie's Mysterious Disappearance (video)|video
1oYO2l3xLl_vH8cdUgsU3uzojKS8BUbnj|HANDOUT (Rewrite - Unit 5 Review)|pdf
13NbphKYOoq7Q-hPX9lxJum2Xmz_nUKcC|LISTENING HANDOUT (Vaccines - Note-taking)|pdf
1xQf9DGl8mECnFBIGFgUq-sm3rAXiQaGw|Vaccines - Listening (Lecture)|audio
1FgliD8VYRoJCDDxWSR7krgGTqLol_zdS|WRITING HANDOUT (Opinion Essay) PRACTICE IV|pdf
17Y0BOEDZP3g1metHRgr6q3Zs_Y19wzr5|ACTIVITY HANDOUT (Proverbs)|pdf
1GzBxe6-aTLwnQhEhf8Eyg0j7eI6Ew4y_|Proverbs List|pdf
1NpXt0USdKL2DdC966z1KcsT04qaMpXNh|ACTIVITY HANDOUT (Project Time: Adverts)|pdf
19XcLm4-wEMjXq8qSzPjIqAE7e5EwI3kf|Self Study Handout Answer Key (Hafta 9)|pdf
1aWz0qoEOHwL38S4iXSRaUvW0mSON7W5S|Self Study Handout Listening Track (Hafta 9)|audio
129TaOs4qR_bt8RHYqbfJsbXSYh3qf49u|L4 Fall Week 9 Program|pdf
19AWbJ8ARjanYmUU9oyWY2oolfRj9F9g5|PPT (So and Such)|pptx
11fK6Qi5IcDdH1J4yKT_2oOrPI5vyYc8q|PPT (So and Such) (PDF)|pdf
173e0rbMwlA1BLg17a_K_G49SHdk_MbAx|HANDOUT (So and Such)|pdf
1HDPYhDy-1IRaXZ7nF8Nf6F8jgdQzOwyU|PPT SPEAKING (Places)|pptx
14l6baKqrHigxa3fq3fzag2GS_Y3i4GSb|PPT SPEAKING (Places) (PDF)|pdf
1py7haZq2V6AmR50hI7DMJccZEt6FCd3F|HANDOUT (Vocabulary and Grammar B1+ U6A)|pdf
11J5E5XUhyNkMjlGA5kpzmApZmrAKBhfQ|INTEGRATED HANDOUT (Dark Tourism)|pdf
1FkrarnmLS84s7RLGqApZT9qlrLnw4Hzn|PPT SPEAKING (Environmental Awareness)|pptx
18mVckpYf2xGPbo5PMLAkHsL7WejTN43d|PPT SPEAKING (Environmental Awareness) (PDF)|pdf
1xWbJ1PRXsO1HYKX_iUVTaHjWqntb7iD4|INTEGRATED HANDOUT (Climate Summit and Environmental Issues)|pdf
143HfAciLjOyGvbbhtdEkfv5VUuZNNvCp|HANDOUT (Listening and Writing - Sustainable Fashion)|pdf
1qXf9kFbTK1VcVVVlEnPw3X1YjfdPecmJ|Sustainable Fashion - Listening Track|audio
1iqss_d2mkXyrDoR1Xc3K0dndlt82Ac_B|PPT SPEAKING (Communication)|pptx
1o7Ip9yallnvgiRVYaWD_HeLoL-o-b_9_|PPT SPEAKING (Communication) (PDF)|pdf
15S2ZAPMuN3kiGDHw-A_Nv41X5Jf2YGaw|Follow Up Questions for Speaking Topics (Communication)|pdf
1Vv9OeDsKyUWhhweGzGHfqjfqTtmUMjrY|ACTIVITY HANDOUT (Role Play - Environment)|pdf
1ynWjTAxUH5P7mO_9nRFpykr_yUVclBhA|Role Cards (Environment)|pdf
1uJCOC-CyEykkzTBhvDgSR8B1P9Oqm-Rb|PPT (Be, Get Used to)|pptx
1O8mSDekHQuuBwaM1H7IDELc9Mjl5JaBJ|PPT (Be, Get Used to) (PDF)|pdf
1RD-Th99D8KHJ3SbTXa06OB5N0nrAmVxx|HANDOUT (Be, Get Used to)|pdf
1HWN3WbkcCeO3dDZcMrgK1a3JTsivEb77|ACTIVITY HANDOUT (Be, Get Used to)|pdf
1oawvp1trpkoePtDUoO2wqs_ZTu3etc50|HANDOUT (Vocabulary and Grammar B1+ U6B)|pdf
1mbknOmUkk5SopSc1Dmxw5aSFQEfsn0lF|PPT (Reading Strategies V - Sentence Insertion)|pptx
1k2pz8VGGtaQSTliF89720ILlEqFrTImm|PPT (Reading Strategies V - Sentence Insertion) (PDF)|pdf
1KM2ZLxZl-IVbQULpzgXJJJSo6diX1AsS|HANDOUT (Sentence Insertion)|pdf
1zt9KbsUpFXbaMEXQcoxGTeXWx70uSy_i|HANDOUT (Reading - Ephemeral Art)|pdf
1KyWklBx2ckinQygno2gDFc8x0z9mqtp7|HANDOUT (Listening - Working Nights)|pdf
1lyTY1XdpPj8Hj5-C-Hsqabvzd0eticby|Self Study Handout Listening Track 1 (Hafta 10)|audio
1GMWRE1fVks4BxNniKuWKBIzopC4SFUVC|Self Study Handout Listening Track 2 (Hafta 10)|audio
1nv4MpJvlqSriZp7VhmGBbIPij4P8LfGu|L4 Fall Week 10 Program|pdf
190rmtiS39JiDsXxbGAos2RPVc1mL1Rw8|L4 Fall Week 10 Objectives|pdf
1Y9_LYDMjWisc6jNjpGDVopmDqt4mrrki|PPT SPEAKING (Challenges)|pptx
1LWb9-TacIR-wF1LGO3eEF3TkMiZlfgS6|PPT SPEAKING (Challenges) (PDF)|pdf
1VagjDd85RnRieNjyaX08WwcUdSKj6qGc|Follow Up Questions for Speaking Topics (Challenges)|pdf
1CaLNbxPXw-nufF2awSDm-clyeWBCi_9e|HANDOUT (Vocabulary B1+ U6C)|pdf
1p5HYavyUEx859uztyTrtEpPFnWo7beg4|HANDOUT (Reading) (Hafta 11 Pazartesi)|pdf
1cwvkqICNJ7cf406rjvwLiNVuOfqQqASC|PPT (Reading Strategies VI - Making Inferences)|pptx
1AXpaut2GYDZkK-jaubNZc5kqOXdo15Yk|PPT (Reading Strategies VI - Making Inferences) (PDF)|pdf
1tXO0CmrhfiUtfPXoKqfwbVQ7z4HT0V0I|HANDOUT (Reading Strategies VI - Making Inferences)|pdf
1sUDy_HkCX5zc3m58Ss4vdQ76bSIGr_UC|INTEGRATED HANDOUT (Living Abroad)|pdf
1LThPpYqgdebQk09SV0IMl0KTDnw6dbuK|Living Abroad - Listening Track|audio
19yDonNbCBOQfr8hgQSR45xfRcWR-YlWS|PPT SPEAKING (Revision Units 1-6)|pptx
1MBAblut0qG0w7O3xOAX2pxuMW7B8pQqS|PPT SPEAKING (Revision Units 1-6) (PDF)|pdf
1xL0WihJqQ-l8y2WT3gVd-b8sNhoJuz-h|ACTIVITY HANDOUT (Places)|pdf
1gS0MZOx77w8r6AJMeCAGKrW4HrsrM4dp|HANDOUT 1 (Places and Home)|pdf
1o9lBdUAh4suxgxdGhdlDFS3MFdDgvGph|HANDOUT 2 (Places and Home)|pdf
1EWUq9te6AJpEGPQD0uOAcwmsoNfaVMrV|HANDOUT (Vocabulary B1+ U6D)|pdf
1DslrrSs72FR9NjQh3rwRx5UO-NQfvxQb|HANDOUT (Vocabulary Review Units 1-6)|pdf
16N0cPrvYfwOdYQyQpssvcJkhgAYiP4-P|HANDOUT (Reading) (Hafta 11 Çarşamba)|pdf
1R4SCyO-fNgHoyG75v8H_QTVj2ziMZj1r|HANDOUT (Listening) (Hafta 11)|pdf
13OUQlUDEQohhtx5_yC1ro3I7H71VP5kl|Listening Handout Track 1 (Hafta 11)|audio
1MYvwOaHhECeNas6CDHgf8-U2HVFEebhk|Listening Handout Track 2 (Hafta 11)|audio
1COxHahen5VsAnx9zyPADwLMLs0M2_Vuu|Listening Handout Track 3 (Hafta 11)|audio
1lRWMnfXp9AkFwpv-B7kx7rKKIanIfBXl|INTEGRATED HANDOUT (Cyber Security)|pdf
1Ay2rEgwJqipr4jZlfcHUi6mlRy0ptvOZ|Cyber Security (video)|video
1QPmWmDaU4pq92iTgysPLuaZxxDrWpwZY|HANDOUT (Revision Test - Use of English)|pdf
1Z-xaNWsnOZOVqGkH4_GLMFUpGdY4c21i|Self Study Handout (Hafta 11)|pdf
1UqRw45Fx5mgpHeMf8z1b7B4MgvrGbRnu|Self Study Handout Answer Key (Hafta 11)|pdf
1LXs3GyYJtS6gPrE7MqvENZiuQkk53Nmc|Self Study Handout Listening Track (Hafta 11)|audio
1oxDN1MdqRQ2zgO5WRt9yub9NI5Ud_STy|Self Study - Units 1-6 Vocabulary Revision Test|pdf
1zH1iFPKP-UyJqI3cbQZyBF_cVZKsibz_|Self Study - Reading Sentence Insertion and Inference|pdf
1CG5MOucgBh9o6OrJz123Ti58qVJSrtYn|L4 Fall Week 11 Program|pdf
1UFnoIdedRK7cNoPEGCjAGOX3V9IAe0Qr|L4 Fall Week 11 Objectives|pdf
1qHhutpfr4R9hmTwJG_N45Cd9TkdI8rcG|L4 Fall Week 11 (tüm materyaller, tek PDF)|pdf
16MwtmjsQKsxzkTIYaOPnmCD_NVJ0P1YV|PPT (Reported Speech)|pptx
1RMvQnhPYKg7ylIo7ENWGKwq9llmSOWzg|PPT (Reported Speech) (PDF)|pdf
1TKpcPALafy_WPuFiI8hb19fRIY4VgcOl|HANDOUT 1 (Reported Speech)|pdf
1nESC-1t8T8y4vw6ZfCUA0yhRly0X_m1b|HANDOUT 2 (Grammar B1+ U7A)|pdf
1yXV1l4-MfCfRjt87a7_EoCfy0j4ZdknT|ACTIVITY HANDOUT (Reported Speech)|pdf
1-Haa15Y0ByGmJkgt9qE4gx9ytBpnQ1rd|HANDOUT (Vocabulary B1+ U7A)|pdf
17IGliK0G3oRvB8JVhfORlqREU6QNbIGx|Reported Statements (extra exercises)|pdf
1E48H2aICioGgjmB8Mz7kiMIwI5SMS0Ku|Reported Questions (extra exercises)|pdf
1U1rXwbZ7ccYNuTDRlFyHaEkLM14VWfvk|PPT (Passives)|pptx
1c9b7uZrYbQdvSc49VZP097VSdOPCgb8X|PPT (Passives) (PDF)|pdf
14R9grFDcTlBtMZ_tPL4GG9iu-T6Yw5x2|HANDOUT 1 (Passives)|pdf
1ypQSixylZnE5YxHGjo5W16kMmjTlObFl|HANDOUT 2 (Grammar B1+ U7B)|pdf
1ECAFgx2v6ORkloj2k2rpwq92dkMKW5bP|HANDOUT (Vocabulary B1+ U7B)|pdf
1HOdKWsTgROIfwcCE0zltd9JUEwrSw7VY|HANDOUT (Listening) (Hafta 12)|pdf
1Gob7uSJ1W-7LeYqDB3yKMXMwfpD_31AU|Listening Track 1 - Montgomery Bus Boycott (Hafta 12)|audio
1nnG3X6pLrh8OvJ_Uhu_DVdLHMocVrLKY|Listening Track 2 (Hafta 12)|audio
19AF4vcRFLHiMcrLf9wV5Ryf3_zuSkjOT|HANDOUT (Rewrite Passives)|pdf
151MxrYyI827UeaQzDI0qUdMwre4_OO1Q|HANDOUT (Reading - The Science of Luck)|pdf
1c8codxenp04ybi8LwXEETuevpZRVyt_g|HANDOUT (Reading) (Hafta 12 Cuma)|pdf
1ew6csUOiG_67vkShzRGLxEfdwoHo9DXk|Self Study Handout (Hafta 12)|pdf
1XTnVwQ6Z4FH60MEgtdW0pl2gjU8dg9gd|Self Study Handout Answer Key (Hafta 12)|pdf
1kRtNP4f-CpR58K1S2pY0794xFTNHU8rV|L4 Fall Week 12 Program|pdf
1U9yiUHFUlqSoRfsNTfRFAeNsdbDPLcJb|L4 Fall Week 12 Objectives|pdf
1XJtE9-vq-PSAa1pT0udOW2H3cQM1eQXN|L4 Fall Week 12 (tüm materyaller, tek PDF)|pdf
1mMD6ndoh1a0yjvP84T7z7xxsy_kZm9UR|PPT (Avoiding Repetition)|pptx
1lKuCqo1DvorZl_rf8rrVGl5SugaFUUIu|PPT (Avoiding Repetition) (PDF)|pdf
1WiXI2BCYxvHev4424Uoh-gh1rSX9OJNH|HANDOUT (Vocabulary B1+ U7C & D)|pdf
11yXlamLbhyb_47YpHltlYAURfGM0eJbH|INTEGRATED HANDOUT (Social Media and Mental Health)|pdf
1t19SD7_P9Dr3iLJJRScZaKNrOWNL3-LZ|Social Media and Mental Health (video)|video
1mhJ8vmxStOi7FJqAkcF3TFyQjwxC1iXB|Proficiency Mock Exam II (PME 2)|pdf
1IX-JwRzVXur9LHXODn2W2P4cHbrOJU0K|Writing Mock Exam II (PME 2 Writing)|pdf
1JhH2uEjydmz0yj0w9dQESkZDhu-PFlCs|PME 2 Listening Track 1|audio
1QZrLj0l6GCvfdrXantG4NN9sluV8HJMO|PME 2 Listening Track 2|audio
1tMN1LAO0eULtuI7tA7JplSDbvndFkwhA|PME 2 Listening Track 3|audio
1DyVcWeEaelD1vsxOMw_ZnZmo1f1qbBoi|PME 2 Listening (tam kayıt)|audio
1mVwMIgMY5OufAdKDEIgqgIyPEjs6HMek|INTEGRATED HANDOUT (Modern Digital Craze)|pdf
1pZwZP9VEA_q6Phdofzir-9-J7gEMHl4F|Beyond the Screen - Modern Digital Craze (video)|video
1K-o6bVMvmhvZ_pEBeqca0wyNrpYuTtet|PPT (Gateway Speaking Exam Procedure & Practice I)|pptx
1o6woYlNatjI2bXlihM5NdUVS7blCMEri|PPT (Gateway Speaking Exam Procedure & Practice I) (PDF)|pdf
1cGtEEbOD0V37uHM_dWpraB1ID3N5ThX3|Speaking Exam Rating Scale (Intermediate)|pdf
1Ai6PBdojgA9VpRfzxb8o2z3zDNHR4Edy|REVISION HANDOUT FOR PROGRESS TEST II|pdf
1V8P2LoRHp9iXZP6DPes7ND8iDASKel0d|Revision Handout Track 1 (Progress Test II)|audio
1ZY-bYG7LQRtSTGd_cLM7opAKKuKy3EHo|Revision Handout Track 2 (Progress Test II)|audio
163BVm5RKv6ukha4LPc6mrguIR6jJ_13C|Revision Handout Track 3 (Progress Test II)|audio
1t17QNU1Tz-88RBDtlz1EwlC1WZBqpWJg|Revision Handout Track 4 (Progress Test II)|audio
1IgN4ZQ4uiZVsqUnJdkWX72XLp6ljxiS0|HANDOUT (Vocabulary Review Units 1-7)|pdf
1Ldq8NlMx62xFp5e1BjMkFjsWimJAOK0y|Self Study Handout (Hafta 13)|pdf
1mDeeR_HFJ3nRVzgdOXzug96yxFi7_bZ0|Self Study Handout Answer Key (Hafta 13)|pdf
1tvQ3tV6D7QKLvMAEFwC2miH-wN_vVHUx|Self Study Handout Listening Track 1 (Hafta 13)|audio
1OO2ONSqqsv12ssHfb7_1d8sAchKqFP8l|Self Study Handout Listening Track 2 (Hafta 13)|audio
1Ge9tojyzoDL6kbpnfVENDbXucBEN-HR4|L4 Fall Week 13 Program|pdf
1ZqUG6jqouoXMLNbITDux039zCAAFgsyv|L4 Fall Week 13 Objectives|pdf
1YmX9M4aqUQYi9C-9PCQvp5-CikWBGW3Q|L4 Fall Week 13 (tüm materyaller, tek PDF)|pdf"""
for line in raw.splitlines():
    i,t,k = line.split("|"); F[t]=(i,k)
used=set()
def R(*titles):
    out=[]
    for t in titles:
        i,k=F[t]; used.add(t)
        out.append({"title":t,"url":f"https://drive.google.com/file/d/{i}/view","kind":k})
    return out

courses = [
 {"id":"grammar","name":"Grammar","emoji":"🧩","color":"#2F5BD3","topics":[
   {"id":"narrative","name":"Narrative Tenses","resources":R("HANDOUT 1 (Narrative Tenses)","HANDOUT 2 (Narrative Tenses - Rewrite)","Narrative tenses","Past perfect vs past simple exercises")},
   {"id":"perfect","name":"Present Perfect & Continuous / Past Simple","resources":R("PPT (Present Perfect Continuous)","PPT (Present Perfect Continuous) (PDF)","HANDOUT (Present Perfect, Present Perfect Continuous, Past Simple)","ACTIVITY HANDOUT (Present Perfect Continuous board game)","Past simple vs present perfect","Present Perfect Simple vs Present Perfect Progressive","Present Perfect Simple vs Present Perfect Progressive (PDF)","Simple vs progressive chart","Simple vs progressive chart (PDF)","Stative verbs","Stative verbs (PDF)")},
   {"id":"verbpatterns","name":"Verb Patterns","resources":R("PPT (Verb Patterns)","PPT (Verb Patterns) (PDF)","HANDOUT (Verb Patterns)","ACTIVITY HANDOUT 1 (Verb Patterns)","ACTIVITY HANDOUT 2 (Verb Patterns)","Gerund / infinitive verbs list")},
   {"id":"relative","name":"Relative Clauses","resources":R("PPT (Relative Clauses)","PPT (Relative Clauses) (PDF)","PPT (V-ing / to infinitive with Relative Clauses)","PPT (V-ing / to infinitive with Relative Clauses) (PDF)","HANDOUT (Relative Clauses - Rewrite)","ACTIVITY HANDOUT (Relative Clauses board game)","Relative clauses context","Relative clauses context (Word)","Relative clauses context (Word) (PDF)")},
   {"id":"conditionals","name":"Conditional Structures","resources":R("PPT (Conditional Structures)","PPT (Conditional Structures) (PDF)","HANDOUT 1 (Conditional Structures)","HANDOUT 2 (Rewrite Conditional Structures)")},
   {"id":"modals","name":"Necessity, Obligation, Permission","resources":R("PPT (Necessity, Obligation, Permission)","PPT (Necessity, Obligation, Permission) (PDF)","ACTIVITY HANDOUT (Necessity, Obligation, Permission)")},
   {"id":"except","name":"except for / apart from / not even","resources":R("PPT (except for, apart from, not even)","PPT (except for, apart from, not even) (PDF)")},
   {"id":"past-plans","name":"Past Plans and Intentions (was going to, meant to)","resources":R("PPT (Past Plans and Intentions)","PPT (Past Plans and Intentions) (PDF)","HANDOUT (Past Plans Intentions)","WORKSHEET (Past Plans and Intentions)")},
   {"id":"indirect-questions","name":"Indirect and Negative Questions","resources":R("PPT (Indirect and Negative Questions)","PPT (Indirect and Negative Questions) (PDF)","HANDOUT 1 (Indirect and Negative Questions)","HANDOUT 2 (Rewrite Indirect Negative Questions)")},
   {"id":"comparatives","name":"Comparative and Superlative Structures","resources":R("PPT (Comparative and Superlative Structures)","PPT (Comparative and Superlative Structures) (PDF)","HANDOUT 1 (Comparative and Superlative Structures)","HANDOUT 2 (Grammar B1+ U5A U5B)","ACTIVITY HANDOUT (Comparative Structures)")},
   {"id":"purpose","name":"Clauses of Purpose (to, so that, in order to)","resources":R("PPT (Clauses of Purpose)","PPT (Clauses of Purpose) (PDF)","HANDOUT 1 (Clauses of Purpose)","HANDOUT 2 (Rewrite Clauses of Purpose)","WORKSHEET (Clauses of Purpose)")},
   {"id":"causatives","name":"Causatives (have / get something done)","resources":R("PPT (Causatives)","PPT (Causatives) (PDF)","HANDOUT 1 (Causatives - Rewrite)","HANDOUT 2 (Grammar B1+ U5D)","ACTIVITY HANDOUT (Causatives)")},
   {"id":"so-such","name":"So / Such (that)","resources":R("PPT (So and Such)","PPT (So and Such) (PDF)","HANDOUT (So and Such)")},
   {"id":"used-to","name":"Be / Get Used to","resources":R("PPT (Be, Get Used to)","PPT (Be, Get Used to) (PDF)","HANDOUT (Be, Get Used to)","ACTIVITY HANDOUT (Be, Get Used to)")},
   {"id":"reported-speech","name":"Reported Speech","resources":R("PPT (Reported Speech)","PPT (Reported Speech) (PDF)","HANDOUT 1 (Reported Speech)","HANDOUT 2 (Grammar B1+ U7A)","ACTIVITY HANDOUT (Reported Speech)","Reported Statements (extra exercises)","Reported Questions (extra exercises)")},
   {"id":"passives","name":"Passives","resources":R("PPT (Passives)","PPT (Passives) (PDF)","HANDOUT 1 (Passives)","HANDOUT 2 (Grammar B1+ U7B)","HANDOUT (Rewrite Passives)")},
   {"id":"avoiding-repetition","name":"Avoiding Repetition (so, neither, do so, one/ones)","resources":R("PPT (Avoiding Repetition)","PPT (Avoiding Repetition) (PDF)")},
   {"id":"preferences","name":"Expressing Preferences (prefer, would rather)","resources":R("PPT (Expressing Preferences)","PPT (Expressing Preferences) (PDF)","ACTIVITY HANDOUT (Expressing Preferences)","WORKSHEET (Prefer, Would Prefer, Would Rather)")},
 ]},
 {"id":"vocabulary","name":"Vocabulary","emoji":"🔤","color":"#8E63CE","topics":[
   {"id":"vocab-u1","name":"Unit 1 (1A)","resources":R("HANDOUT (Vocabulary B1+ U1A)")},
   {"id":"vocab-u2","name":"Unit 2 (2A–2D)","resources":R("HANDOUT (Vocabulary 2A B)","HANDOUT (Vocabulary How to Activity B1+ U2C)","HANDOUT (Vocabulary B1+ U2D)","HANDOUT (Vocabulary and How to)")},
   {"id":"vocab-u3","name":"Unit 3 (3A–3D)","resources":R("HANDOUT (Vocabulary B1+ U3A)","HANDOUT (Vocabulary How To B1+ 3C)","HANDOUT (Vocabulary and Grammar B1+ U3D)")},
   {"id":"vocab-u4","name":"Unit 4 (4A–4D)","resources":R("HANDOUT (Vocabulary B1+ U4A)","HANDOUT (Vocabulary B1+ U4B)","HANDOUT (Vocabulary How To B1+ U4C)","HANDOUT (Vocabulary B1+ U4D)")},
   {"id":"vocab-u5","name":"Unit 5 (5A–5C)","resources":R("HANDOUT (Vocabulary B1+ U5A U5B)","HANDOUT (Vocabulary How To B1+ U5C)","HANDOUT (Vocabulary Review Units 1-5)")},
   {"id":"vocab-u6","name":"Unit 6 (6A–6D)","resources":R("HANDOUT (Vocabulary and Grammar B1+ U6A)","HANDOUT (Vocabulary and Grammar B1+ U6B)","HANDOUT (Vocabulary B1+ U6C)","HANDOUT (Vocabulary B1+ U6D)","HANDOUT 1 (Places and Home)","HANDOUT 2 (Places and Home)","ACTIVITY HANDOUT (Places)","HANDOUT (Vocabulary Review Units 1-6)")},
   {"id":"vocab-u7","name":"Unit 7 (7A–7D) ve Units 1–7 tekrar","resources":R("HANDOUT (Vocabulary B1+ U7A)","HANDOUT (Vocabulary B1+ U7B)","HANDOUT (Vocabulary B1+ U7C & D)","HANDOUT (Vocabulary Review Units 1-7)")},
   {"id":"vocab-general","name":"Kelime öğrenme","resources":R("HANDOUT (Vocabulary)","PPT (Vocabulary - So What Do You Study)","PPT (Vocabulary - So What Do You Study) (PDF)","Knowing a word","Knowing a word (PDF)")},
 ]},
 {"id":"reading","name":"Reading","emoji":"📖","color":"#3FA36B","topics":[
   {"id":"reading-strategies","name":"Reading Strategies (I–VI)","resources":R("PPT (Reading Strategies I - Introduction)","PPT (Reading Strategies I - Introduction) (PDF)","PPT (Reading Strategies II - Topic, Main Ideas, Supporting Details)","PPT (Reading Strategies II - Topic, Main Ideas, Supporting Details) (PDF)","PPT (Reading Strategies III- Pronoun Reference)","PPT (Reading Strategies III- Pronoun Reference) (PDF)","PPT Reading Strategies IV (Inferring Unknown Words)","PPT Reading Strategies IV (Inferring Unknown Words) (PDF)","HANDOUT (Inferring Unknown Words)","PPT (Reading Strategies V - Sentence Insertion)","PPT (Reading Strategies V - Sentence Insertion) (PDF)","HANDOUT (Sentence Insertion)","PPT (Reading Strategies VI - Making Inferences)","PPT (Reading Strategies VI - Making Inferences) (PDF)","HANDOUT (Reading Strategies VI - Making Inferences)","Self Study - Reading Sentence Insertion and Inference")},
   {"id":"reading-practice","name":"Reading alıştırmaları","resources":R("HANDOUT (Reading)","HANDOUT (Reading) 2","Reading practice","HANDOUT (Reading - Making a Movie)","GREAT HIP HOP HOAX (Reading)","HANDOUT (Reading - Agatha Christie)","HANDOUT (Reading - Ephemeral Art)","HANDOUT (Reading) (Hafta 11 Pazartesi)","HANDOUT (Reading) (Hafta 11 Çarşamba)","HANDOUT (Reading - The Science of Luck)","HANDOUT (Reading) (Hafta 12 Cuma)")},
 ]},
 {"id":"listening","name":"Listening","emoji":"🎧","color":"#3AA6B9","topics":[
   {"id":"listening-strategies","name":"Listening Strategies (I–IV)","resources":R("PPT (Listening Strategies I - Introduction)","PPT (Listening Strategies I - Introduction) (PDF)","PPT (Listening Strategies II)","HANDOUT (Listening Strategies II)","Listening 1 - Sounds for a Tiny Dragon","Listening 2 - Spoilers in the Group Chat","PPT (Listening Strategies III)","PPT (Listening Strategies III) (PDF)","Listening Strategies III - Track 1","Listening Strategies III - Track 2","Listening Strategies III - Track 3","Self Study Handout Listening Track (Hafta 7)","PPT (Listening Strategies IV - Note Taking)","PPT (Listening Strategies IV - Note Taking) (PDF)","HANDOUT (Listening Note Taking)","Listening Note Taking - Track 1 (Third Culture Kids)","Listening Note Taking - Track 2 (Video Games)")},
   {"id":"listening-lectures","name":"Lecture dinleme ve not alma","resources":R("HANDOUT LISTENING & SPEAKING (Online Advertisement)","Online Advertisement - Listening (Lecture)","LISTENING HANDOUT (Vaccines - Note-taking)","Vaccines - Listening (Lecture)","Self Study Handout Listening Track (Hafta 9)","HANDOUT (Listening - Working Nights)","Self Study Handout Listening Track 1 (Hafta 10)","Self Study Handout Listening Track 2 (Hafta 10)","HANDOUT (Listening) (Hafta 11)","Listening Handout Track 1 (Hafta 11)","Listening Handout Track 2 (Hafta 11)","Listening Handout Track 3 (Hafta 11)","Self Study Handout Listening Track (Hafta 11)","HANDOUT (Listening) (Hafta 12)","Listening Track 1 - Montgomery Bus Boycott (Hafta 12)","Listening Track 2 (Hafta 12)","Self Study Handout Listening Track 1 (Hafta 13)","Self Study Handout Listening Track 2 (Hafta 13)")},
 ]},
 {"id":"writing","name":"Writing","emoji":"✍️","color":"#E0893A","topics":[
   {"id":"essay-structure","name":"Opinion Essay: giriş, gelişme, sonuç","resources":R("WRITING HANDOUT (Introductory Paragraph)","WRITING HANDOUT (Body Paragraphs)","WRITING HANDOUT (Concluding Paragraph)","WRITING HANDOUT (Points to Notice)","PPT (Opinion Essay)","PPT (Opinion Essay) (PDF)")},
   {"id":"paragraph-to-essay","name":"Opinion Paragraph → Opinion Essay","resources":R("PPT (From Opinion Paragraph to Opinion Essay)","PPT (From Opinion Paragraph to Opinion Essay) (PDF)","WRITING HANDOUT (From Opinion Paragraph to Opinion Essay)")},
   {"id":"essay-samples","name":"Örnek essay'ler ve pratik","resources":R("WRITING HANDOUT (Sample Opinion Essays)","PPT WRITING (Sample Opinion Essays)","PPT WRITING (Sample Opinion Essays) (PDF)","WRITING HANDOUT (Opinion Essay) Practice I","WRITING HANDOUT (Opinion Essay) PRACTICE III","WRITING HANDOUT (Opinion Essay) PRACTICE IV","Opinion essay peer evaluation checklist","Opinion essay peer evaluation checklist (PDF)")},
   {"id":"linkers","name":"Linkers (bağlaçlar)","resources":R("WRITING HANDOUT (Opinion Essay Linkers)")},
 ]},
 {"id":"speaking","name":"Speaking","emoji":"🗣️","color":"#D65B7F","topics":[
   {"id":"speaking-topics","name":"Speaking konuları","resources":R("PPT SPEAKING (Talking about Yourself)","PPT SPEAKING (Talking about Yourself) (PDF)","PPT SPEAKING (Habits)","PPT SPEAKING (Habits) (PDF)","PPT SPEAKING (Pet Hates)","PPT SPEAKING (Pet Hates) (PDF)","PPT SPEAKING (Learning)","PPT SPEAKING (Learning) (PDF)","PPT SPEAKING (Work Life)","PPT SPEAKING (Work Life) (PDF)","PPT SPEAKING (The Mic is Yours)","PPT SPEAKING (The Mic is Yours) (PDF)","PPT SPEAKING (Expressing Preferences)","PPT SPEAKING (Expressing Preferences) (PDF)","ACTIVITY HANDOUT (Role Play Job Interview)","PPT SPEAKING (A Truth A Lie)","PPT SPEAKING (A Truth A Lie) (PDF)","Follow up Questions","PPT SPEAKING (Film Making)","PPT SPEAKING (Film Making) (PDF)","PPT SPEAKING (Consumption Habits)","PPT SPEAKING (Consumption Habits) (PDF)","SPEAKING - Follow-up questions","PPT SPEAKING (Agatha Christie)","PPT SPEAKING (Agatha Christie) (PDF)","PPT LISTENING & SPEAKING (Online Advertisement)","PPT LISTENING & SPEAKING (Online Advertisement) (PDF)","PPT SPEAKING (Places)","PPT SPEAKING (Places) (PDF)","PPT SPEAKING (Environmental Awareness)","PPT SPEAKING (Environmental Awareness) (PDF)","PPT SPEAKING (Communication)","PPT SPEAKING (Communication) (PDF)","Follow Up Questions for Speaking Topics (Communication)","PPT SPEAKING (Challenges)","PPT SPEAKING (Challenges) (PDF)","Follow Up Questions for Speaking Topics (Challenges)","PPT SPEAKING (Revision Units 1-6)","PPT SPEAKING (Revision Units 1-6) (PDF)")},
   {"id":"speaking-tips","name":"Konuşmayı geliştirme","resources":R("TELL ME MORE (Perfect speaking)","PPT (Using AI to Learn English)","PPT (Using AI to Learn English) (PDF)")},
   {"id":"gateway-speaking","name":"Gateway Speaking Exam","resources":R("PPT (Gateway Speaking Exam Procedure & Practice I)","PPT (Gateway Speaking Exam Procedure & Practice I) (PDF)","Speaking Exam Rating Scale (Intermediate)")},
   {"id":"presentation","name":"Sunum (Presentation Skills I–IV) ve grup projesi","resources":R("PPT (Group Project: Our Class Our Story)","PPT (Group Project: Our Class Our Story) (PDF)","PPT (Presentation Skills I)","PPT (Presentation Skills I) (PDF)","PPT (Presentation Skills II - Organizing Content, Presentation Tools)","PPT (Presentation Skills II - Organizing Content, Presentation Tools) (PDF)","Citing Sources in a Presentation (Instruction)","Citing Sources in a Presentation (Instruction) (PDF)","Citing Sources in a Presentation (Practice)","Citing Sources Listening","PPT (Presentation Skills IV - Final Review)","PPT (Presentation Skills IV - Final Review) (PDF)","Presentation Rating Scale","PPT (Effective Presenters and Listeners)","PPT (Effective Presenters and Listeners) (PDF)")},
 ]},
 {"id":"units","name":"Ünite materyalleri","emoji":"🧭","color":"#5B7FD6","topics":[
   {"id":"unit-habits","name":"Habits / The Hoarding Habit","resources":R("INTEGRATED HANDOUT (Habits)","INTEGRATED HANDOUT (The Hoarding Habit)","Video 1 - The Hoarding Habit","Video 2 - Hoarder Denise's House Tour")},
   {"id":"unit-work","name":"Work Life","resources":R("INTEGRATED HANDOUT (Work Life)","PPT (From University to the Office)","PPT (From University to the Office) (PDF)","Why does Japan work so hard (video)")},
   {"id":"unit-change","name":"Big Changes / The New Normal","resources":R("INTEGRATED HANDOUT (Big Changes in History)","INTEGRATED HANDOUT (The New Normal)")},
   {"id":"unit-future","name":"University of the Future / Algorithm","resources":R("ACTIVITY HANDOUT (The University of the Future)","INTEGRATED HANDOUT (The Algorithm Knows You)")},
   {"id":"unit-teamwork","name":"Teamwork (Unit 3C)","resources":R("INTEGRATED HANDOUT (Teamwork)")},
   {"id":"unit-strange","name":"Strange Stories (Unit 4)","resources":R("INTEGRATED HANDOUT (Strange Stories and the Facts Behind Them)")},
   {"id":"unit-consumption","name":"Consumption (Unit 5)","resources":R("INTEGRATED HANDOUT (Consumption)","Inside the Mind of a Gen Z Consumer (video)","Consumption - Listening Track 1","Consumption - Listening Track 2","Consumption - Listening Track 3","Consumption - Listening Track 4")},
   {"id":"unit-consumer-trap","name":"The Consumer Trap / Online Ads (Unit 5C)","resources":R("INTEGRATED HANDOUT (The Consumer Trap)","Online Ads (video)","ACTIVITY HANDOUT (Project Time: Adverts)")},
   {"id":"unit-christie","name":"Agatha Christie (Unit 5D)","resources":R("Agatha Christie's Mysterious Disappearance (video)")},
   {"id":"unit-environment","name":"Environment (Unit 6)","resources":R("INTEGRATED HANDOUT (Climate Summit and Environmental Issues)","HANDOUT (Listening and Writing - Sustainable Fashion)","Sustainable Fashion - Listening Track","ACTIVITY HANDOUT (Role Play - Environment)","Role Cards (Environment)")},
   {"id":"unit-dark-tourism","name":"Dark Tourism / Travel (Unit 6A)","resources":R("INTEGRATED HANDOUT (Dark Tourism)")},
   {"id":"unit-home-away","name":"Home & Away / Living Abroad (Unit 6)","resources":R("INTEGRATED HANDOUT (Living Abroad)","Living Abroad - Listening Track")},
   {"id":"unit-cyber","name":"Cyber Security","resources":R("INTEGRATED HANDOUT (Cyber Security)","Cyber Security (video)")},
   {"id":"unit-screen","name":"Beyond the Screen / Social Media (Unit 7)","resources":R("INTEGRATED HANDOUT (Social Media and Mental Health)","Social Media and Mental Health (video)","INTEGRATED HANDOUT (Modern Digital Craze)","Beyond the Screen - Modern Digital Craze (video)")},
   {"id":"unit-proverbs","name":"Proverbs (atasözleri)","resources":R("ACTIVITY HANDOUT (Proverbs)","Proverbs List")},
   {"id":"unit-video","name":"Video etkinlikleri","resources":R("ACTIVITY HANDOUT (Video)","Video (Activity)","Activity handout video")},
 ]},
 {"id":"exam-prep","name":"Sınav hazırlık","emoji":"🎯","color":"#C62828","topics":[
   {"id":"mock-exams","name":"Deneme sınavları (Proficiency Mock Exam)","resources":R("Proficiency Mock Exam II (PME 2)","Writing Mock Exam II (PME 2 Writing)","PME 2 Listening Track 1","PME 2 Listening Track 2","PME 2 Listening Track 3","PME 2 Listening (tam kayıt)")},
   {"id":"quiz1-l4","name":"L4 Quiz 1 hazırlık","resources":R("L4 Quiz 1 özet kağıdı","L4 Quiz 1 Grammar çalışma kağıdı","L4 Quiz 1 Grammar çalışma kağıdı (PDF)","L4 Quiz 1 deneme testi")},
   {"id":"revision","name":"Genel tekrar (B1)","resources":R("REVISION HANDOUT (B1)","Self Study Handout Answer Key","Self Study Handout (Hafta 7)","Self Study Handout Answer Key (Hafta 7)","REVISION HANDOUT FOR PROGRESS TEST","Self Study Handout (Hafta 8)","Self Study Handout Answer Key (Hafta 8)","Self Study Handout Listening Track (Hafta 8)","HANDOUT (Rewrite - Unit 5 Review)","Self Study Handout Answer Key (Hafta 9)","HANDOUT (Revision Test - Use of English)","Self Study - Units 1-6 Vocabulary Revision Test","Self Study Handout (Hafta 11)","Self Study Handout Answer Key (Hafta 11)","Self Study Handout (Hafta 12)","Self Study Handout Answer Key (Hafta 12)","L4 Fall Week 11 (tüm materyaller, tek PDF)","L4 Fall Week 12 (tüm materyaller, tek PDF)","REVISION HANDOUT FOR PROGRESS TEST II","Revision Handout Track 1 (Progress Test II)","Revision Handout Track 2 (Progress Test II)","Revision Handout Track 3 (Progress Test II)","Revision Handout Track 4 (Progress Test II)","Self Study Handout (Hafta 13)","Self Study Handout Answer Key (Hafta 13)","L4 Fall Week 13 (tüm materyaller, tek PDF)")},
   {"id":"program","name":"Haftalık program ve ders saatleri","resources":R("PPT (Haftalık Ders Programı ve İçeriği)","PPT (Haftalık Ders Programı ve İçeriği) (PDF)","L4 Fall Week 6 Program","L4 Fall Week 9 Program","L4 Fall Week 10 Program","L4 Fall Week 10 Objectives","L4 Fall Week 11 Program","L4 Fall Week 11 Objectives","L4 Fall Week 12 Program","L4 Fall Week 12 Objectives","L4 Fall Week 13 Program","L4 Fall Week 13 Objectives")},
 ]},
]
# ---- Haftalık program (Harmanlanmış Eğitim, L4 Fall). gün: 1=Pzt … 5=Cuma, 6=bu hafta (günü belli değil), 0=kendi çalışman (self-study) ----
# Drive'da olan dosyalar başlığıyla, olmayanlar ("!" ile) sadece listede görünür.
WEEKS = {
 1: [(0,"Stative verbs"),(0,"Stative verbs (PDF)"),(0,"Simple vs progressive chart"),(0,"Simple vs progressive chart (PDF)"),(0,"Knowing a word"),(0,"Knowing a word (PDF)"),
     (0,"!tense-review-1|pdf"),(0,"!common mistakes in writing|pdf"),(0,"!Knowing a word worksheet|docx")],
 2: [(1,"Activity handout video"),(1,"ACTIVITY HANDOUT (Video)"),(1,"HANDOUT (Vocabulary B1+ U1A)"),(1,"!HANDOUT 1 (Narrative Tenses) Listening PART I|audio"),
     (1,"HANDOUT 1 (Narrative Tenses)"),(1,"HANDOUT 2 (Narrative Tenses - Rewrite)"),(1,"!Narrative Tenses|pptx"),(1,"PPT SPEAKING (Talking about Yourself)"),(1,"PPT SPEAKING (Talking about Yourself) (PDF)"),
     (2,"HANDOUT (Reading)"),(2,"!Introduction to Academic Writing|pptx"),(2,"PPT (From Opinion Paragraph to Opinion Essay)"),(2,"PPT (From Opinion Paragraph to Opinion Essay) (PDF)"),(2,"WRITING HANDOUT (From Opinion Paragraph to Opinion Essay)"),
     (3,"ACTIVITY HANDOUT 1 (Verb Patterns)"),(3,"ACTIVITY HANDOUT 2 (Verb Patterns)"),(3,"HANDOUT (Verb Patterns)"),(3,"PPT (Verb Patterns)"),(3,"PPT (Verb Patterns) (PDF)"),(3,"!Video - Verb Patterns|video"),
     (4,"HANDOUT (Vocabulary and How to)"),(4,"PPT (except for, apart from, not even)"),(4,"PPT (except for, apart from, not even) (PDF)"),
     (5,"INTEGRATED HANDOUT (The Hoarding Habit)"),(5,"!Listening Track|audio"),(5,"Video 1 - The Hoarding Habit"),(5,"Video 2 - Hoarder Denise's House Tour"),
     (0,"Narrative tenses"),(0,"Past perfect vs past simple exercises"),(0,"!Past perfect tense - explanation|link"),(0,"!GERUNDS and INFINITIVES (7 verbs)|pdf"),(0,"Gerund / infinitive verbs list")],
 3: [(1,"ACTIVITY HANDOUT (Present Perfect Continuous board game)"),(1,"HANDOUT (Present Perfect, Present Perfect Continuous, Past Simple)"),(1,"PPT (Present Perfect Continuous)"),(1,"PPT (Present Perfect Continuous) (PDF)"),
     (2,"INTEGRATED HANDOUT (The New Normal)"),(2,"Video (Activity)"),
     (3,"INTEGRATED HANDOUT (Habits)"),(3,"PPT SPEAKING (Habits)"),(3,"PPT SPEAKING (Habits) (PDF)"),(3,"WRITING HANDOUT (Opinion Essay Linkers)"),
     (4,"ACTIVITY HANDOUT (Relative Clauses board game)"),(4,"HANDOUT (Relative Clauses - Rewrite)"),(4,"PPT (Relative Clauses)"),(4,"PPT (Relative Clauses) (PDF)"),(4,"PPT (V-ing / to infinitive with Relative Clauses)"),(4,"PPT (V-ing / to infinitive with Relative Clauses) (PDF)"),
     (5,"!ARE YOU A PEOPLE PLEASER - QUIZ|pdf"),(5,"HANDOUT (Vocabulary 2A B)"),(5,"!people_pleaser_quiz|html"),(5,"PPT (Reading Strategies I - Introduction)"),(5,"PPT (Reading Strategies I - Introduction) (PDF)"),
     (0,"Past simple vs present perfect"),(0,"Present Perfect Simple vs Present Perfect Progressive"),(0,"Present Perfect Simple vs Present Perfect Progressive (PDF)"),(0,"TELL ME MORE (Perfect speaking)"),
     (0,"Relative clauses context (Word)"),(0,"Relative clauses context (Word) (PDF)"),(0,"Relative clauses context"),(0,"!Reading comprehension|pdf")],
 4: [(1,"HANDOUT (Vocabulary How to Activity B1+ U2C)"),(1,"!PET HATES - QUIZ|pdf"),(1,"PPT (Reading Strategies II - Topic, Main Ideas, Supporting Details)"),(1,"PPT (Reading Strategies II - Topic, Main Ideas, Supporting Details) (PDF)"),(1,"PPT SPEAKING (Pet Hates)"),(1,"PPT SPEAKING (Pet Hates) (PDF)"),
     (2,"HANDOUT (Vocabulary B1+ U2D)"),(2,"INTEGRATED HANDOUT (Big Changes in History)"),(2,"!Top 10 Historical Events That Changed the World|video"),
     (3,"!Reading Speaking Activity (Stereotypes)|pdf"),(3,"WRITING HANDOUT (Introductory Paragraph)"),
     (4,"!Reading Speaking Activity|pdf"),(4,"WRITING HANDOUT (Body Paragraphs)"),
     (5,"!Opinion Essay Rating Scale Scoring Guideline|pdf"),(5,"WRITING HANDOUT (Concluding Paragraph)"),(5,"WRITING HANDOUT (Points to Notice)")],
 5: [(1,"HANDOUT (Vocabulary B1+ U3A)"),(1,"HANDOUT 1 (Conditional Structures)"),(1,"HANDOUT 2 (Rewrite Conditional Structures)"),(1,"PPT (Conditional Structures)"),(1,"PPT (Conditional Structures) (PDF)"),(1,"PPT SPEAKING (Work Life)"),(1,"PPT SPEAKING (Work Life) (PDF)"),
     (2,"!HANDOUT (Listening) Track 1|audio"),(2,"!HANDOUT (Listening) Track 2|audio"),(2,"!HANDOUT (Listening) Track 3|audio"),(2,"!HANDOUT (Listening)|pdf"),(2,"PPT (Listening Strategies I - Introduction)"),(2,"PPT (Listening Strategies I - Introduction) (PDF)"),
     (2,"PPT WRITING (Sample Opinion Essays)"),(2,"PPT WRITING (Sample Opinion Essays) (PDF)"),(2,"WRITING HANDOUT (Opinion Essay) Practice I"),(2,"WRITING HANDOUT (Sample Opinion Essays)"),
     (3,"ACTIVITY HANDOUT (Necessity, Obligation, Permission)"),(3,"!HANDOUT (Rewrite Necessity, Obligation, Permission)|pdf"),(3,"HANDOUT (Vocabulary)"),(3,"PPT (Necessity, Obligation, Permission)"),(3,"PPT (Necessity, Obligation, Permission) (PDF)"),
     (4,"INTEGRATED HANDOUT (Work Life)"),(4,"Why does Japan work so hard (video)"),(4,"HANDOUT (Reading) 2"),(4,"PPT (Reading Strategies III- Pronoun Reference)"),(4,"PPT (Reading Strategies III- Pronoun Reference) (PDF)"),
     (5,"PPT (From University to the Office)"),(5,"PPT (From University to the Office) (PDF)"),(5,"PPT (Vocabulary - So What Do You Study)"),(5,"PPT (Vocabulary - So What Do You Study) (PDF)"),
     (0,"Reading practice"),(0,"Opinion essay peer evaluation checklist"),(0,"Opinion essay peer evaluation checklist (PDF)")],
 # Hafta 6 (L4 FALL WEEK 6 PROGRAM.pdf): Pzt 3C, Salı 3D, Çarş. listening/writing, Perş. Cumhuriyet Bayramı, Cuma 3D devam
 6: [(1,"PPT Reading Strategies IV (Inferring Unknown Words) (PDF)"),(1,"HANDOUT (Inferring Unknown Words)"),(1,"PPT (Presentation Skills I) (PDF)"),
     (1,"INTEGRATED HANDOUT (Teamwork)"),(1,"HANDOUT (Vocabulary How To B1+ 3C)"),
     (2,"PPT (Expressing Preferences) (PDF)"),(2,"PPT SPEAKING (Expressing Preferences) (PDF)"),(2,"ACTIVITY HANDOUT (Role Play Job Interview)"),
     (2,"WORKSHEET (Prefer, Would Prefer, Would Rather)"),
     (3,"PPT (Listening Strategies II)"),(3,"HANDOUT (Listening Strategies II)"),(3,"Listening 1 - Sounds for a Tiny Dragon"),
     (3,"Listening 2 - Spoilers in the Group Chat"),(3,"WRITING HANDOUT (Opinion Essay) PRACTICE III"),
     (5,"PPT (Opinion Essay) (PDF)"),(5,"ACTIVITY HANDOUT (Expressing Preferences)"),(5,"HANDOUT (Vocabulary and Grammar B1+ U3D)"),(5,"!Quizlet SO B1+ Unit 3|link"),
     (0,"L4 Fall Week 6 Program"),(0,"!Workbook s. 22-23|pdf"),(0,"Self Study Handout Answer Key")],
 # Hafta 7 (Harmanlanmış Eğitim ekran görüntüsü, 2 Kasım): Pzt 4A, Salı listening + 4A integrated, Çarş. 4B, Perş. 4C, Cuma 4D
 7: [(1,"PPT (Past Plans and Intentions) (PDF)"),(1,"HANDOUT (Past Plans Intentions)"),(1,"WORKSHEET (Past Plans and Intentions)"),
     (1,"Follow up Questions"),(1,"PPT SPEAKING (A Truth A Lie) (PDF)"),(1,"HANDOUT (Vocabulary B1+ U4A)"),
     (2,"PPT (Listening Strategies III) (PDF)"),(2,"Listening Strategies III - Track 1"),(2,"Listening Strategies III - Track 2"),(2,"Listening Strategies III - Track 3"),
     (2,"INTEGRATED HANDOUT (Strange Stories and the Facts Behind Them)"),
     (3,"PPT (Indirect and Negative Questions) (PDF)"),(3,"HANDOUT 1 (Indirect and Negative Questions)"),(3,"HANDOUT 2 (Rewrite Indirect Negative Questions)"),
     (3,"HANDOUT (Vocabulary B1+ U4B)"),(3,"PPT (Presentation Skills II - Organizing Content, Presentation Tools) (PDF)"),
     (4,"HANDOUT (Reading - Making a Movie)"),(4,"HANDOUT (Vocabulary How To B1+ U4C)"),(4,"PPT SPEAKING (Film Making) (PDF)"),
     (5,"HANDOUT (Vocabulary B1+ U4D)"),
     (0,"Self Study Handout (Hafta 7)"),(0,"Self Study Handout Listening Track (Hafta 7)"),(0,"Self Study Handout Answer Key (Hafta 7)"),(0,"GREAT HIP HOP HOAX (Reading)")],
 # Hafta 8 (L4 FALL WEEK 8 PROGRAM.pdf): Pzt 5A + Clauses of Purpose, Salı Presentation Skills III + Consumption, Çarş. 5B Comparatives,
 # Perş. Progress Test tekrarı, Cuma 13 Kasım Progress Test I.
 8: [(1,"PPT SPEAKING (Consumption Habits) (PDF)"),(1,"SPEAKING - Follow-up questions"),(1,"PPT (Clauses of Purpose) (PDF)"),(1,"HANDOUT 1 (Clauses of Purpose)"),
     (1,"HANDOUT 2 (Rewrite Clauses of Purpose)"),(1,"WORKSHEET (Clauses of Purpose)"),(1,"!Workbook s. 32-33|pdf"),
     (2,"Citing Sources in a Presentation (Instruction) (PDF)"),(2,"Citing Sources in a Presentation (Practice)"),(2,"Citing Sources Listening"),
     (2,"INTEGRATED HANDOUT (Consumption)"),(2,"Inside the Mind of a Gen Z Consumer (video)"),(2,"Consumption - Listening Track 1"),(2,"Consumption - Listening Track 2"),
     (2,"Consumption - Listening Track 3"),(2,"Consumption - Listening Track 4"),
     (3,"HANDOUT 1 (Comparative and Superlative Structures)"),(3,"HANDOUT (Vocabulary B1+ U5A U5B)"),(3,"HANDOUT 2 (Grammar B1+ U5A U5B)"),
     (3,"PPT (Comparative and Superlative Structures) (PDF)"),(3,"ACTIVITY HANDOUT (Comparative Structures)"),(3,"!Workbook s. 34-35|pdf"),
     (4,"REVISION HANDOUT FOR PROGRESS TEST"),(4,"HANDOUT (Vocabulary Review Units 1-5)"),
     (0,"Self Study Handout (Hafta 8)"),(0,"Self Study Handout Listening Track (Hafta 8)"),(0,"Self Study Handout Answer Key (Hafta 8)")],
 # Hafta 9 (L4 FALL WEEK 9 PROGRAM.pdf, 16-20 Kasım; günler handout başlıklarından): Pzt 5C Online Advertisement, Salı Presentation Skills IV +
 # The Consumer Trap, Çarş. 5D Causatives, Perş. Listening Strategies IV (not alma) + Agatha Christie, Cuma Unit 5 tekrar + Vaccines + Writing.
 9: [(1,"PPT LISTENING & SPEAKING (Online Advertisement) (PDF)"),(1,"HANDOUT LISTENING & SPEAKING (Online Advertisement)"),(1,"Online Advertisement - Listening (Lecture)"),
     (1,"Online Ads (video)"),(1,"HANDOUT (Vocabulary How To B1+ U5C)"),
     (2,"PPT (Presentation Skills IV - Final Review) (PDF)"),(2,"Presentation Rating Scale"),(2,"PPT (Effective Presenters and Listeners) (PDF)"),
     (2,"INTEGRATED HANDOUT (The Consumer Trap)"),
     (3,"PPT (Causatives) (PDF)"),(3,"HANDOUT 1 (Causatives - Rewrite)"),(3,"HANDOUT 2 (Grammar B1+ U5D)"),(3,"ACTIVITY HANDOUT (Causatives)"),
     (4,"PPT (Listening Strategies IV - Note Taking) (PDF)"),(4,"HANDOUT (Listening Note Taking)"),(4,"Listening Note Taking - Track 1 (Third Culture Kids)"),
     (4,"Listening Note Taking - Track 2 (Video Games)"),(4,"PPT SPEAKING (Agatha Christie) (PDF)"),(4,"HANDOUT (Reading - Agatha Christie)"),
     (4,"Agatha Christie's Mysterious Disappearance (video)"),
     (5,"!Unit 5 Review, s. 66|pdf"),(5,"HANDOUT (Rewrite - Unit 5 Review)"),(5,"LISTENING HANDOUT (Vaccines - Note-taking)"),(5,"Vaccines - Listening (Lecture)"),
     (5,"WRITING HANDOUT (Opinion Essay) PRACTICE IV"),
     (6,"ACTIVITY HANDOUT (Proverbs)"),(6,"Proverbs List"),(6,"ACTIVITY HANDOUT (Project Time: Adverts)"),
     (0,"L4 Fall Week 9 Program"),(0,"!Workbook s. 36-37|pdf"),(0,"!Self Study Handout (Hafta 9)|pdf"),(0,"Self Study Handout Listening Track (Hafta 9)"),
     (0,"Self Study Handout Answer Key (Hafta 9)")],
 # Hafta 10 (L4 FALL WEEK 10 PROGRAM.pdf, 23-27 Kasım; günler handout başlıklarından): Pzt 6A + So/Such + Places, Salı Environment,
 # Çarş. 6B be/get used to, Perş. Reading Strategies V + reading/listening + sunumlar, Cuma sunumlar + Quiz 2 (4. ders).
 10: [(1,"PPT SPEAKING (Places) (PDF)"),(1,"!Speakout B1+ Unit 6 Opener ve 6A, s. 67-69|pdf"),(1,"HANDOUT (So and Such)"),(1,"PPT (So and Such) (PDF)"),
     (1,"HANDOUT (Vocabulary and Grammar B1+ U6A)"),(1,"INTEGRATED HANDOUT (Dark Tourism)"),
     (2,"PPT SPEAKING (Environmental Awareness) (PDF)"),(2,"INTEGRATED HANDOUT (Climate Summit and Environmental Issues)"),
     (2,"HANDOUT (Listening and Writing - Sustainable Fashion)"),(2,"Sustainable Fashion - Listening Track"),(2,"PPT SPEAKING (Communication) (PDF)"),
     (2,"Follow Up Questions for Speaking Topics (Communication)"),(2,"ACTIVITY HANDOUT (Role Play - Environment)"),(2,"Role Cards (Environment)"),
     (3,"!Speakout B1+ 6B, s. 71-73|pdf"),(3,"HANDOUT (Be, Get Used to)"),(3,"PPT (Be, Get Used to) (PDF)"),(3,"ACTIVITY HANDOUT (Be, Get Used to)"),
     (3,"HANDOUT (Vocabulary and Grammar B1+ U6B)"),
     (4,"PPT (Reading Strategies V - Sentence Insertion) (PDF)"),(4,"HANDOUT (Sentence Insertion)"),(4,"HANDOUT (Reading - Ephemeral Art)"),
     (4,"HANDOUT (Listening - Working Nights)"),(4,"!Presentations (Group I)|link"),
     (5,"!Presentations (Group I)|link"),(5,"!Quiz 2 (4. ders)|link"),
     (6,"!Writing Exam I geri bildirimi|link"),
     (0,"L4 Fall Week 10 Program"),(0,"L4 Fall Week 10 Objectives"),(0,"!Workbook s. 38-41|pdf"),(0,"!Self Study Handout (Hafta 10)|pdf"),
     (0,"Self Study Handout Listening Track 1 (Hafta 10)"),(0,"Self Study Handout Listening Track 2 (Hafta 10)")],
 # Hafta 11 (L4 FALL WEEK 11 PROGRAM.pdf, 30 Kasım-4 Aralık; hocanın klasörü gün gün): Pzt 6C, Salı Home & Away, Çarş. 6D + tekrar,
 # Perş. listening + Cyber Security + sunumlar, Cuma Unit 6 Review + sunumlar (Grup 2).
 11: [(1,"PPT SPEAKING (Challenges) (PDF)"),(1,"Follow Up Questions for Speaking Topics (Challenges)"),(1,"HANDOUT (Vocabulary B1+ U6C)"),(1,"HANDOUT (Reading) (Hafta 11 Pazartesi)"),
     (2,"PPT (Reading Strategies VI - Making Inferences) (PDF)"),(2,"HANDOUT (Reading Strategies VI - Making Inferences)"),(2,"INTEGRATED HANDOUT (Living Abroad)"),
     (2,"Living Abroad - Listening Track"),(2,"PPT SPEAKING (Revision Units 1-6) (PDF)"),(2,"ACTIVITY HANDOUT (Places)"),(2,"HANDOUT 1 (Places and Home)"),(2,"HANDOUT 2 (Places and Home)"),
     (3,"HANDOUT (Vocabulary B1+ U6D)"),(3,"HANDOUT (Vocabulary Review Units 1-6)"),(3,"HANDOUT (Reading) (Hafta 11 Çarşamba)"),
     (4,"HANDOUT (Listening) (Hafta 11)"),(4,"Listening Handout Track 1 (Hafta 11)"),(4,"Listening Handout Track 2 (Hafta 11)"),(4,"Listening Handout Track 3 (Hafta 11)"),
     (4,"INTEGRATED HANDOUT (Cyber Security)"),(4,"Cyber Security (video)"),(4,"HANDOUT (Revision Test - Use of English)"),(4,"!Presentations (Group II)|link"),
     (5,"!Speakout B1+ Unit 6 Review, s. 78|pdf"),(5,"!Presentations (Group II)|link"),
     (0,"L4 Fall Week 11 Program"),(0,"L4 Fall Week 11 Objectives"),(0,"L4 Fall Week 11 (tüm materyaller, tek PDF)"),(0,"!Workbook s. 42-45|pdf"),
     (0,"Self Study Handout (Hafta 11)"),(0,"Self Study Handout Listening Track (Hafta 11)"),(0,"Self Study Handout Answer Key (Hafta 11)"),
     (0,"Self Study - Units 1-6 Vocabulary Revision Test"),(0,"Self Study - Reading Sentence Insertion and Inference")],
 # Hafta 12 (L4 FALL WEEK 12 PROGRAM.pdf, 7-11 Aralık): Pzt 7A Reported Speech, Salı Proficiency + Writing Mock Exam 1, Çarş. 7B Passives,
 # Perş. listening + rewrite + reading + sunumlar, Cuma reading + sunumlar (Grup 3).
 12: [(1,"PPT (Reported Speech) (PDF)"),(1,"HANDOUT 1 (Reported Speech)"),(1,"HANDOUT 2 (Grammar B1+ U7A)"),(1,"ACTIVITY HANDOUT (Reported Speech)"),(1,"HANDOUT (Vocabulary B1+ U7A)"),
     (2,"!Proficiency Mock Exam 1|link"),(2,"!Writing Mock Exam 1|link"),(2,"!Geri bildirim dersi|link"),
     (3,"PPT (Passives) (PDF)"),(3,"HANDOUT 1 (Passives)"),(3,"HANDOUT 2 (Grammar B1+ U7B)"),(3,"HANDOUT (Vocabulary B1+ U7B)"),
     (4,"HANDOUT (Listening) (Hafta 12)"),(4,"Listening Track 1 - Montgomery Bus Boycott (Hafta 12)"),(4,"Listening Track 2 (Hafta 12)"),(4,"HANDOUT (Rewrite Passives)"),
     (4,"HANDOUT (Reading - The Science of Luck)"),(4,"!Presentations (Group III)|link"),
     (5,"HANDOUT (Reading) (Hafta 12 Cuma)"),(5,"!Presentations (Group III)|link"),
     (0,"L4 Fall Week 12 Program"),(0,"L4 Fall Week 12 Objectives"),(0,"L4 Fall Week 12 (tüm materyaller, tek PDF)"),(0,"!Workbook s. 46-49|pdf"),
     (0,"Self Study Handout (Hafta 12)"),(0,"Self Study Handout Answer Key (Hafta 12)"),(0,"Reported Statements (extra exercises)"),(0,"Reported Questions (extra exercises)")],
 # Hafta 13 (L4 FALL WEEK 13 PROGRAM.pdf, 14-18 Aralık; hocanın klasörü gün gün): Pzt 7C/7D + Social Media (bu Pazartesi ders saatleri değişik),
 # Salı Proficiency + Writing Mock Exam II + geri bildirim, Çarş. Beyond the Screen + Gateway Speaking, Perş. Progress Test II tekrarı, Cuma Progress Test II.
 13: [(1,"!Pazartesi ders saatleri: 09.00-10.00, 12.00-12.45, 12.55-13.40, 13.50-14.25|link"),(1,"!Speakout B1+ Unit 7 7C, 7D ve Review, s. 86-90|pdf"),
     (1,"INTEGRATED HANDOUT (Social Media and Mental Health)"),(1,"Social Media and Mental Health (video)"),(1,"HANDOUT (Vocabulary B1+ U7C & D)"),(1,"PPT (Avoiding Repetition) (PDF)"),
     (2,"Proficiency Mock Exam II (PME 2)"),(2,"PME 2 Listening Track 1"),(2,"PME 2 Listening Track 2"),(2,"PME 2 Listening Track 3"),(2,"PME 2 Listening (tam kayıt)"),
     (2,"Writing Mock Exam II (PME 2 Writing)"),(2,"!Geri bildirim dersi|link"),
     (3,"INTEGRATED HANDOUT (Modern Digital Craze)"),(3,"Beyond the Screen - Modern Digital Craze (video)"),(3,"PPT (Gateway Speaking Exam Procedure & Practice I) (PDF)"),(3,"Speaking Exam Rating Scale (Intermediate)"),
     (4,"REVISION HANDOUT FOR PROGRESS TEST II"),(4,"Revision Handout Track 1 (Progress Test II)"),(4,"Revision Handout Track 2 (Progress Test II)"),(4,"Revision Handout Track 3 (Progress Test II)"),
     (4,"Revision Handout Track 4 (Progress Test II)"),(4,"HANDOUT (Vocabulary Review Units 1-7)"),
     (5,"!Progress Test II|link"),
     (0,"L4 Fall Week 13 Program"),(0,"L4 Fall Week 13 Objectives"),(0,"L4 Fall Week 13 (tüm materyaller, tek PDF)"),(0,"!Workbook s. 50-51|pdf"),
     (0,"Self Study Handout (Hafta 13)"),(0,"Self Study Handout Answer Key (Hafta 13)"),(0,"Self Study Handout Listening Track 1 (Hafta 13)"),(0,"Self Study Handout Listening Track 2 (Hafta 13)")],
}
byTitle={}
for c in courses:
    for t in c["topics"]:
        for r in t["resources"]: byTitle[r["title"]]=r
weekItems=[]
for w,items in WEEKS.items():
    for order,(day,title) in enumerate(items):
        if title.startswith("!"):
            name,kind=title[1:].split("|")
            weekItems.append({"week":w,"day":day,"title":name,"kind":kind,"order":order})
        else:
            r=byTitle[title]  # yoksa KeyError: başlığı düzelt
            assert "week" not in r, title
            r["week"]=w; r["day"]=day; r["order"]=order

missing=set(F)-used
assert not missing, missing

ALL=["L1","L2","L3","L4"]
def E(id,title,date,time,levels,kind,slot="",place="",notes="",topics=()):
    return {"id":id,"course":"İngilizce","title":title,"date":date,"time":time,"slot":slot,"levels":levels,"kind":kind,"place":place,"notes":notes,"topics":list(topics)}
exams=[
 E("we1-l1","Writing Exam 1 · Daily Routine","2026-10-12","13:40",["L1"],"exam","5. ders"),
 E("quiz1","Quiz 1","2026-10-16","11:45",ALL,"exam","4. ders",notes="L4 konuları: narrative tenses, present perfect, verb patterns, relative clauses, Unit 1–2 kelimeler, reading",topics=["narrative","perfect","verbpatterns","relative","except","vocab-u1","vocab-u2","reading-strategies","quiz1-l4"]),
 E("st1-topic-l34","Speaking Task 1 konu ataması","2026-10-19","09:00",["L3","L4"],"task",topics=["speaking-topics"]),
 E("we1-l2","Writing Exam 1 · Narrative Paragraph","2026-10-23","11:45",["L2"],"exam","4. ders",topics=["narrative"]),
 E("st1-topic-l12","Speaking Task 1 konu ataması","2026-11-02","09:00",["L1","L2"],"task",topics=["speaking-topics"]),
 E("we1-l3","Writing Exam 1 · Opinion Paragraph","2026-11-06","11:45",["L3"],"exam","4. ders",topics=["paragraph-to-essay","linkers"]),
 E("we1-l4","Writing Exam 1 · Opinion Essay","2026-11-06","11:45",["L4"],"exam","4. ders",topics=["essay-structure","paragraph-to-essay","essay-samples","linkers"]),
 E("mp1-topic","Mini Presentation konu ataması · Grup 1","2026-11-09","09:00",["L3"],"task",topics=["presentation"]),
 E("p1-topic","Presentation konu ataması · Grup 1","2026-11-09","09:00",["L4"],"task",topics=["presentation"]),
 E("pt1","Progress Test 1","2026-11-13","09:00",ALL,"exam",notes="Saat duyurulacak",topics=["revision","comparatives","purpose","past-plans","indirect-questions","vocab-u4","vocab-u5"]),
 E("mp2-topic","Mini Presentation konu ataması · Grup 2","2026-11-16","09:00",["L3"],"task",topics=["presentation"]),
 E("p2-topic","Presentation konu ataması · Grup 2","2026-11-16","09:00",["L4"],"task",topics=["presentation"]),
 E("st1-sub-l34","Speaking Task 1 teslim","2026-11-16","17:00",["L3","L4"],"task","17:00'ye kadar",topics=["speaking-topics","speaking-tips"]),
 E("mp3-topic","Mini Presentation konu ataması · Grup 3","2026-11-23","09:00",["L3"],"task",topics=["presentation"]),
 E("p3-topic","Presentation konu ataması · Grup 3","2026-11-23","09:00",["L4"],"task",topics=["presentation"]),
 E("mp1","Mini Presentation · Grup 1","2026-11-23","09:00",["L3"],"presentation","10. hafta (23–27 Kasım)",topics=["presentation"]),
 E("p1","Presentation · Grup 1","2026-11-23","09:00",["L4"],"presentation","10. hafta (23–27 Kasım)",topics=["presentation"]),
 E("quiz2","Quiz 2","2026-11-27","11:35",ALL,"exam","4. ders · 11.35–12.20",notes="Kapsam: 25 Kasım dahil işlenen her şey. Speakout B1+ Student's Book Unit 1–5 ve 6B (s. 73 dahil), Workbook Unit 1–5 ve 6B (s. 41 dahil), handout ve PPT'ler. Bölümler: Listening (40 puan, çoktan seçmeli); Use of English (60 puan): çoktan seçmeli cloze, kelime bankasıyla boşluk doldurma, rewrite. Reading ve writing yok.",topics=["narrative","perfect","verbpatterns","relative","except","conditionals","modals","preferences","past-plans","indirect-questions","comparatives","purpose","causatives","so-such","used-to","vocab-u1","vocab-u2","vocab-u3","vocab-u4","vocab-u5","vocab-u6","listening-strategies","listening-lectures","revision"]),
 E("st1-sub-l12","Speaking Task 1 teslim","2026-11-30","17:00",["L1","L2"],"task","17:00'ye kadar",topics=["speaking-topics","speaking-tips"]),
 E("st2-topic-l12","Speaking Task 2 (Role-play) konu ataması","2026-11-30","09:00",["L1","L2"],"task",topics=["speaking-topics"]),
 E("mp2","Mini Presentation · Grup 2","2026-11-30","09:00",["L3"],"presentation","11. hafta (30 Kasım–4 Aralık)",topics=["presentation"]),
 E("p2","Presentation · Grup 2","2026-11-30","09:00",["L4"],"presentation","11. hafta (30 Kasım–4 Aralık)",topics=["presentation"]),
 E("st2","Speaking Task 2 · Role-play (sınıfta)","2026-12-07","09:00",["L1","L2"],"exam","12. hafta (7–11 Aralık)",topics=["speaking-topics"]),
 E("mp3","Mini Presentation · Grup 3","2026-12-07","09:00",["L3"],"presentation","12. hafta (7–11 Aralık)",topics=["presentation"]),
 E("p3","Presentation · Grup 3","2026-12-07","09:00",["L4"],"presentation","12. hafta (7–11 Aralık)",topics=["presentation"]),
 E("pt2","Progress Test 2","2026-12-18","09:00",ALL,"exam",notes="Saat duyurulacak. Tekrar: Revision Handout for Progress Test II (+ 4 dinleme kaydı) ve Vocabulary Review Units 1-7.",topics=["revision","vocab-u7","reported-speech","passives"]),
 E("we2-l1","Writing Exam 2 · Narrative Paragraph","2026-12-21","13:40",["L1"],"exam","5. ders",topics=["narrative"]),
 E("we2-l2","Writing Exam 2 · Opinion Paragraph","2026-12-21","13:40",["L2"],"exam","5. ders",topics=["paragraph-to-essay","linkers"]),
 E("we2-l3","Writing Exam 2 · Opinion Paragraph","2026-12-21","13:40",["L3"],"exam","5. ders",topics=["paragraph-to-essay","linkers"]),
 E("we2-l4","Writing Exam 2 · Opinion Essay","2026-12-21","13:40",["L4"],"exam","5. ders",topics=["essay-structure","paragraph-to-essay","essay-samples","linkers"]),
 E("makeup","Quiz ve Progress Test telafi","2026-12-28","09:00",ALL,"exam"),
 E("gateway","Gateway Exam","2027-01-04","09:00",ALL,"exam","4–6 Ocak",topics=["revision"]),
 E("proficiency","Proficiency Exam","2027-01-11","09:00",ALL,"exam","11–12 Ocak",topics=["revision"]),
]
# Sadece L4: diğer kurların sınavları çıkarılır, kur bilgisi tutulmaz.
exams=[{k:v for k,v in e.items() if k!="levels"} for e in exams if "L4" in e["levels"]]
cat={"updated":"2026-12-17","termStart":"2026-09-21","note":"SouNote ortak ders kataloğu (Ankara Üniversitesi YDYO 2026-2027 Güz, L4). Uygulama bu dosyayı Drive'daki SouNote-katalog.json dosyasından okur; değişiklik herkesin uygulamasında görünür.",
     "courses":courses,"exams":exams,"weekItems":weekItems}
json.dump(cat, open('app/src/main/assets/catalog.json','w'), ensure_ascii=False, indent=1)
print(len(F), "dosya,", sum(len(t['resources']) for c in courses for t in c['topics']), "kaynak,", len(exams), "sınav/ödev")
