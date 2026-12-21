#[test]
#[expect(deprecated, reason = "compares the transitional copy with the domain")]
fn the_check_of_web_and_the_check_of_the_domain_agree_on_one_line() {
    let inputs = [
        "Anna",
        "a\0b",
        "a\u{1b}b",
        "a\u{7f}b",
        "a\u{85}b",
        "a\nb",
        "a\rb",
        "a\tb",
        "a\u{200d}b",
        "a\u{2028}b",
        "a\u{9f}b",
        "",
    ];
    for input in inputs {
        assert_eq!(
            web::holds_control_character(input, false),
            roster_domain::holds_control_character(input),
            "{input:?}"
        );
    }
}
