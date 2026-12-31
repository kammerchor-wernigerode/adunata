use std::io::ErrorKind;
use std::path::PathBuf;

const FILES: [&str; 2] = [".env.local", ".env"];

#[must_use]
pub fn setting(name: &str) -> Option<String> {
    let workspace = workspace_of_the_test();
    first_value(name, std::env::var(name).ok(), |file| {
        workspace
            .as_ref()
            .map_or_else(String::new, |folder| content_of(&folder.join(file)))
    })
}

fn workspace_of_the_test() -> Option<PathBuf> {
    std::env::current_dir()
        .ok()?
        .ancestors()
        .find(|folder| folder.join("Cargo.lock").is_file())
        .map(PathBuf::from)
}

fn content_of(file: &PathBuf) -> String {
    match std::fs::read_to_string(file) {
        Ok(content) => content,
        Err(error) if error.kind() == ErrorKind::NotFound => String::new(),
        Err(error) => panic!("{} cannot be read: {error}", file.display()),
    }
}

fn first_value(
    name: &str,
    environment: Option<String>,
    read: impl Fn(&str) -> String,
) -> Option<String> {
    environment.filter(|value| !value.is_empty()).or_else(|| {
        FILES
            .iter()
            .find_map(|file| value_in(file, &read(file), name))
    })
}

fn value_in(file: &str, content: &str, name: &str) -> Option<String> {
    let mut found = None;
    for (index, line) in content.lines().enumerate() {
        let line = line.trim_start();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        let (key, value) = line
            .split_once('=')
            .filter(|(key, value)| is_variable_name(key) && is_plain(value))
            .unwrap_or_else(|| {
                panic!(
                    "line {} of server/{file} must have the form KEY=value without quotes or trailing comments",
                    index + 1
                )
            });
        if key == name && !value.is_empty() {
            found = Some(value.to_owned());
        }
    }
    found
}

fn is_variable_name(key: &str) -> bool {
    !key.is_empty()
        && !key.starts_with(|first: char| first.is_ascii_digit())
        && key
            .chars()
            .all(|character| character == '_' || character.is_ascii_alphanumeric())
}

fn is_plain(value: &str) -> bool {
    !value.starts_with(['"', '\''])
        && !value.ends_with(char::is_whitespace)
        && !value.contains(" #")
        && !value.contains("\t#")
}

#[cfg(test)]
mod tests {
    use super::*;

    fn files(file: &str) -> String {
        match file {
            ".env.local" => "# LOCAL=0\nALL=local\nLOCAL=first\nBLANK=\nLOCAL=local\n",
            _ => "ALL=shared\nLOCAL=shared\nBLANK=shared\n",
        }
        .to_owned()
    }

    #[test]
    fn environment_wins_over_the_local_file_over_the_shared_file() {
        let environment = || Some("environment".to_owned());
        assert_eq!(first_value("ALL", environment(), files), environment());
        let found = |name| first_value(name, Some(String::new()), files);
        assert_eq!(found("LOCAL").as_deref(), Some("local"));
        assert_eq!(found("BLANK").as_deref(), Some("shared"));
        assert_eq!(found("UNSET"), None);
    }

    #[test]
    fn malformed_line_never_sends_tests_to_the_services_of_the_shared_file() {
        for line in [
            "export PORT=1",
            "PO-RT=1",
            "\u{feff}PORT=1",
            "PORT=\"1\"",
            "PORT",
        ] {
            let read = |file: &str| match file {
                ".env.local" => format!("HOST=localhost\n{line}\n"),
                _ => "PORT=2\n".to_owned(),
            };
            let outcome = std::panic::catch_unwind(|| first_value("PORT", None, read));
            let message = *outcome.expect_err(line).downcast::<String>().unwrap();
            assert!(
                message.starts_with("line 2 of server/.env.local "),
                "{message}"
            );
        }
    }
}
