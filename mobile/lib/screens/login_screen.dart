import 'package:flutter/material.dart';

// StatefulWidget : l'écran a un état qui change (ce qu'on tape, plus tard "chargement…")
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

// Le _ au début = privé à ce fichier (Dart n'a pas de mot-clé "private")
class _LoginScreenState extends State<LoginScreen> {
  final _formKey =
      GlobalKey<FormState>(); // permet de valider tout le formulaire
  final _emailController = TextEditingController(); // lit le texte du champ
  final _passwordController = TextEditingController();
  bool _obscure = true;

  // Appelé quand l'écran disparaît : on libère la mémoire des contrôleurs
  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  void _submit() {
    // validate() appelle le "validator" de chaque champ ; false si un champ a une erreur
    if (!_formKey.currentState!.validate()) return;

    debugPrint('Email : ${_emailController.text.trim()}');
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('Formulaire valide (connexion à l\'API : étape 4)'),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;

    return Scaffold(
      // structure de base d'un écran
      body: SafeArea(
        // évite l'encoche et la barre d'état
        child: Center(
          child: SingleChildScrollView(
            // défile quand le clavier s'ouvre
            padding: const EdgeInsets.all(24),
            child: Form(
              key: _formKey,
              child: Column(
                // empile les enfants verticalement
                crossAxisAlignment:
                    CrossAxisAlignment.stretch, // pleine largeur
                children: [
                  Text(
                    'ServiceHub',
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                      fontWeight: FontWeight.bold,
                      color: colors.primary,
                    ),
                  ),
                  const SizedBox(height: 8), // un espace, comme un margin
                  const Text(
                    'Connectez-vous à votre compte',
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 32),

                  TextFormField(
                    controller: _emailController,
                    keyboardType: TextInputType.emailAddress, // clavier avec @
                    autocorrect: false,
                    decoration: const InputDecoration(
                      labelText: 'Email',
                      border: OutlineInputBorder(),
                    ),
                    // Renvoie un message d'erreur, ou null si c'est valide
                    validator: (value) {
                      if (value == null || value.trim().isEmpty) {
                        return 'Email requis';
                      }
                      if (!value.contains('@')) return 'Email invalide';
                      return null;
                    },
                  ),
                  const SizedBox(height: 16),

                  TextFormField(
                    controller: _passwordController,
                    obscureText: _obscure, // cache le texte tapé
                    decoration: InputDecoration(
                      labelText: 'Mot de passe',
                      suffixIcon: IconButton(
                        icon: Icon(
                          _obscure ? Icons.visibility : Icons.visibility_off,
                        ),
                        onPressed: () {
                          setState(() => _obscure = !_obscure);
                        },
                        tooltip: _obscure
                            ? 'Afficher le mot de passe'
                            : 'Masquer le mot de passe',
                      ),
                      border: const OutlineInputBorder(),
                    ),
                    validator: (value) => (value == null || value.isEmpty)
                        ? 'Mot de passe requis'
                        : null,
                  ),
                  const SizedBox(height: 24),

                  FilledButton(
                    onPressed: _submit,
                    child: const Padding(
                      padding: EdgeInsets.symmetric(vertical: 14),
                      child: Text('Se connecter'),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
